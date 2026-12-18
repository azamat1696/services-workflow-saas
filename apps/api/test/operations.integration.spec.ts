import { INestApplication } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { loadApiEnv, withDatabaseName } from "@serviceflow/config";
import { createPrismaClient } from "@serviceflow/database";
import request from "supertest";
import type TestAgent from "supertest/lib/agent";

import { AppModule } from "../src/app.module";
import { configureApp } from "../src/configure-app";
import { loadRootEnv } from "../src/load-env";

const ORIGIN = "http://127.0.0.1:3000";

describe("customer and draft job integration", () => {
  let app: INestApplication;
  let server: ReturnType<INestApplication["getHttpServer"]>;

  beforeAll(async () => {
    loadRootEnv();
    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl) {
      throw new Error("DATABASE_URL is required for integration tests");
    }
    process.env.DATABASE_URL = withDatabaseName(databaseUrl, "serviceflow_test");
    process.env.APP_ENV = "test";
    process.env.NODE_ENV = "test";
    const env = loadApiEnv(process.env);
    app = await NestFactory.create(AppModule.register(env), { logger: false });
    configureApp(app, env);
    await app.init();
    server = app.getHttpServer();
  });

  afterAll(async () => {
    await app.close();
  });

  it("T08 rejects an address that belongs to another customer in the same tenant", async () => {
    const owner = await onboard("address-owner");
    const first = await createCustomer(owner, "Birinci");
    const second = await createCustomer(owner, "Ikinci");
    const address = await post(owner.agent, `/api/v1/customers/${second.id}/addresses`, owner.csrf, {
      label: "Ev",
      addressLine: "Sokak 2",
      city: "Ankara",
      countryCode: "TR",
    });
    expect(address.status).toBe(201);
    owner.csrf = await csrf(owner.agent);
    const mismatched = await post(owner.agent, "/api/v1/requests", owner.csrf, {
      customerId: first.id,
      addressId: address.body.data.id,
      source: "PHONE",
      description: "Yanlış adres",
      state: "READY",
    });
    expect(mismatched.status).toBe(422);
    expect(mismatched.body.error.code).toBe("ADDRESS_CUSTOMER_MISMATCH");
    const prisma = prismaClient();
    try {
      const stored = await prisma.customerAddress.findUnique({ where: { id: address.body.data.id as string } });
      expect(stored?.customerId).toBe(second.id);
    } finally {
      await prisma.$disconnect();
    }
  });

  it("T09 converts one ready request into one draft job even when convert runs twice", async () => {
    const owner = await onboard("convert-owner");
    const customer = await createCustomer(owner, "Donusum");
    owner.csrf = await csrf(owner.agent);
    const serviceType = await post(owner.agent, "/api/v1/service-types", owner.csrf, {
      name: "Arıza",
      code: `ariza-${Math.random().toString(16).slice(2, 8)}`,
      defaultDurationMinutes: 60,
    });
    expect(serviceType.status).toBe(201);
    owner.csrf = await csrf(owner.agent);
    const address = await post(owner.agent, `/api/v1/customers/${customer.id}/addresses`, owner.csrf, {
      label: "Ev",
      addressLine: "Sokak 1",
      city: "İstanbul",
      countryCode: "TR",
    });
    expect(address.status).toBe(201);
    owner.csrf = await csrf(owner.agent);
    const created = await post(owner.agent, "/api/v1/requests", owner.csrf, {
      customerId: customer.id,
      addressId: address.body.data.id,
      serviceTypeId: serviceType.body.data.id,
      source: "PHONE",
      description: "Klima soğutmuyor",
      state: "READY",
    });
    expect(created.status).toBe(201);
    const requestId = created.body.data.id as string;
    owner.csrf = await csrf(owner.agent);
    const [first, second] = await Promise.all([
      post(owner.agent, `/api/v1/requests/${requestId}/convert`, owner.csrf, {}),
      post(owner.agent, `/api/v1/requests/${requestId}/convert`, owner.csrf, {}),
    ]);
    expect([first.status, second.status].sort()).toEqual([200, 201]);
    expect(first.body.data.id).toBe(second.body.data.id);
    expect(first.body.data.status).toBe("DRAFT");
    expect(first.body.data.number).toMatch(/^SF-\d{6}$/);
    expect(JSON.stringify(first.body.data.customer)).not.toMatch(/phone|notes/);
    const repeated = await post(owner.agent, `/api/v1/requests/${requestId}/convert`, owner.csrf, {});
    expect(repeated.status).toBe(200);
    expect(repeated.body.data.number).toBe(first.body.data.number);

    const other = await onboard("convert-other");
    const hidden = await other.agent.get(`/api/v1/customers/${customer.id}`).set("Origin", ORIGIN);
    expect(hidden.status).toBe(404);
    const list = await other.agent.get("/api/v1/customers").set("Origin", ORIGIN);
    expect(list.status).toBe(200);
    expect((list.body.data as Array<{ name: string }>).map((item) => item.name)).not.toContain("Donusum");

    const prisma = prismaClient();
    try {
      expect(await prisma.workOrder.count({ where: { requestId, tenantId: owner.tenantId } })).toBe(1);
      const audit = await prisma.auditLog.findFirst({
        where: { tenantId: owner.tenantId, entityId: first.body.data.id as string, action: "request.convert" },
      });
      expect(audit?.actorMembershipId).toBe(owner.membershipId);
      expect(JSON.stringify(audit?.changesRedacted)).not.toMatch(/phone|notes|password/);
    } finally {
      await prisma.$disconnect();
    }
  });

  async function createCustomer(
    owner: { agent: TestAgent; csrf: string },
    name: string,
  ): Promise<{ id: string }> {
    owner.csrf = await csrf(owner.agent);
    const response = await post(owner.agent, "/api/v1/customers", owner.csrf, { type: "PERSON", name });
    expect(response.status).toBe(201);
    expect(response.body.data).not.toHaveProperty("passwordHash");
    return { id: response.body.data.id as string };
  }

  async function onboard(label: string): Promise<{
    agent: TestAgent;
    csrf: string;
    tenantId: string;
    membershipId: string;
  }> {
    const email = uniqueEmail(label);
    const agent = request.agent(server);
    const registered = await post(agent, "/api/v1/auth/register", await csrf(agent), {
      email,
      password: "correct-horse-1",
      displayName: label,
      tenantName: label,
      tenantSlug: uniqueSlug(label),
      timezone: "Europe/Istanbul",
      locale: "tr",
    });
    expect(registered.status).toBe(201);
    const verified = await post(agent, "/api/v1/auth/verify-email", await csrf(agent), {
      token: registered.body.data.verificationToken,
    });
    expect(verified.status).toBe(200);
    const loggedIn = await post(agent, "/api/v1/auth/login", await csrf(agent), {
      email,
      password: "correct-horse-1",
    });
    expect(loggedIn.status).toBe(200);
    const me = await agent.get("/api/v1/auth/me").set("Origin", ORIGIN);
    const membership = me.body.data.memberships[0] as { id: string; tenantId: string };
    return {
      agent,
      csrf: loggedIn.body.data.csrfToken as string,
      tenantId: membership.tenantId,
      membershipId: membership.id,
    };
  }
});

function post(agent: TestAgent, path: string, token: string, body: Record<string, unknown>) {
  return agent.post(path).set("Origin", ORIGIN).set("X-CSRF-Token", token).send(body);
}

async function csrf(agent: TestAgent): Promise<string> {
  const response = await agent.get("/api/v1/auth/csrf");
  expect(response.status).toBe(200);
  return response.body.data.csrfToken as string;
}

function uniqueEmail(label: string): string {
  return `${label}.${Date.now()}.${Math.random().toString(16).slice(2)}@example.test`;
}

function uniqueSlug(label: string): string {
  return `${label}-${Math.random().toString(16).slice(2, 10)}`.toLowerCase().replace(/[^a-z0-9-]/g, "");
}

function prismaClient() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL missing");
  }
  return createPrismaClient(databaseUrl);
}
