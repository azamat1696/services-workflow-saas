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

describe("identity integration", () => {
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

  it("T01 registers an owner and rejects a duplicate email without a second tenant", async () => {
    const email = uniqueEmail("owner");
    const slug = uniqueSlug("klima");
    const agent = request.agent(server);
    const first = await post(agent, "/api/v1/auth/register", await csrf(agent), {
      email,
      password: "correct-horse-1",
      displayName: "Owner",
      tenantName: "Klima A",
      tenantSlug: slug,
      timezone: "Europe/Istanbul",
      locale: "tr",
    });
    expect(first.status).toBe(201);
    expect(first.body.data.verificationToken).toEqual(expect.any(String));
    expect(JSON.stringify(first.body)).not.toMatch(/passwordHash/);

    const duplicate = await post(agent, "/api/v1/auth/register", await csrf(agent), {
      email: email.toUpperCase(),
      password: "correct-horse-1",
      displayName: "Other",
      tenantName: "Klima B",
      tenantSlug: uniqueSlug("other"),
      timezone: "Europe/Istanbul",
      locale: "tr",
    });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe("REGISTRATION_REJECTED");
    expect(duplicate.body.error.message.toLowerCase()).not.toMatch(/exist|already|taken/);

    const prisma = prismaClient();
    try {
      const users = await prisma.user.count({ where: { emailNormalized: email } });
      expect(users).toBe(1);
    } finally {
      await prisma.$disconnect();
    }
  });

  it("T02 switches tenant and rotates the session", async () => {
    const owner = await onboard("switch-owner");
    const guest = await onboard("switch-guest");
    const invited = await post(owner.agent, "/api/v1/invites", owner.csrf, {
      email: guest.email,
      role: "MANAGER",
    });
    expect(invited.status).toBe(201);
    const accepted = await post(guest.agent, "/api/v1/invites/accept", await csrf(guest.agent), {
      token: invited.body.data.inviteToken,
      password: "correct-horse-1",
      displayName: "Guest",
    });
    expect(accepted.status).toBe(200);

    const before = guest.sessionCookie;
    const switched = await post(guest.agent, "/api/v1/auth/switch-tenant", await csrf(guest.agent), {
      tenantId: owner.tenantId,
    });
    expect(switched.status).toBe(200);
    expect(switched.body.data.activeTenantId).toBe(owner.tenantId);
    expect(sessionCookie(switched)).not.toBe(before);
    guest.csrf = switched.body.data.csrfToken as string;

    const me = await guest.agent.get("/api/v1/auth/me").set("Origin", ORIGIN);
    expect(me.status).toBe(200);
    expect(me.body.data.activeTenantId).toBe(owner.tenantId);
    expect(me.body.data.memberships).toHaveLength(2);
  });

  it("T03 hides another tenant membership and does not change it", async () => {
    const a = await onboard("iso-a");
    const b = await onboard("iso-b");
    const read = await a.agent.get(`/api/v1/members/${b.membershipId}`).set("Origin", ORIGIN);
    expect(read.status).toBe(404);
    const write = await patch(a.agent, `/api/v1/members/${b.membershipId}`, a.csrf, { role: "TECHNICIAN" });
    expect(write.status).toBe(404);
    const prisma = prismaClient();
    try {
      const membership = await prisma.membership.findUnique({ where: { id: b.membershipId } });
      expect(membership?.role).toBe("OWNER");
    } finally {
      await prisma.$disconnect();
    }
  });

  it("T04 denies a technician from changing another membership", async () => {
    const owner = await onboard("tech-owner");
    const techEmail = uniqueEmail("tech");
    const invited = await post(owner.agent, "/api/v1/invites", owner.csrf, {
      email: techEmail,
      role: "TECHNICIAN",
    });
    const techAgent = request.agent(server);
    const accepted = await post(techAgent, "/api/v1/invites/accept", await csrf(techAgent), {
      token: invited.body.data.inviteToken,
      password: "correct-horse-1",
      displayName: "Tech",
    });
    expect(accepted.status).toBe(200);
    const loggedIn = await login(techAgent, techEmail);
    const denied = await patch(techAgent, `/api/v1/members/${owner.membershipId}`, loggedIn.csrf, {
      role: "OWNER",
    });
    expect(denied.status).toBe(403);
    expect(denied.body.error.code).toBe("FORBIDDEN");
  });

  it("T05 rejects demoting or disabling the last owner", async () => {
    const owner = await onboard("last-owner");
    const demote = await patch(owner.agent, `/api/v1/members/${owner.membershipId}`, owner.csrf, {
      role: "MANAGER",
    });
    expect(demote.status).toBe(409);
    expect(demote.body.error.code).toBe("LAST_OWNER");
    const disable = await post(owner.agent, `/api/v1/members/${owner.membershipId}/disable`, owner.csrf, {});
    expect(disable.status).toBe(409);
  });

  it("T06 denies expired sessions, logged out sessions, and sessions revoked by reset", async () => {
    const owner = await onboard("expire");
    const prisma = prismaClient();
    try {
      await prisma.session.updateMany({
        where: { userId: owner.userId, revokedAt: null },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });
    } finally {
      await prisma.$disconnect();
    }
    const expired = await owner.agent.get("/api/v1/auth/me");
    expect(expired.status).toBe(401);

    const again = await onboard("logout");
    const loggedOut = await post(again.agent, "/api/v1/auth/logout", again.csrf, {});
    expect(loggedOut.status).toBe(200);
    const afterLogout = await again.agent.get("/api/v1/auth/me");
    expect(afterLogout.status).toBe(401);

    const resetUser = await onboard("reset");
    const previous = resetUser.sessionCookie;
    const forgot = await post(resetUser.agent, "/api/v1/auth/forgot-password", await csrf(resetUser.agent), {
      email: resetUser.email,
    });
    expect(forgot.status).toBe(200);
    const reset = await post(resetUser.agent, "/api/v1/auth/reset-password", await csrf(resetUser.agent), {
      token: forgot.body.data.resetToken,
      password: "correct-horse-2",
    });
    expect(reset.status).toBe(200);
    const reused = await request(server).get("/api/v1/auth/me").set("Cookie", previous);
    expect(reused.status).toBe(401);
  });

  it("T07 rejects a mutation without origin or CSRF and writes nothing", async () => {
    const email = uniqueEmail("csrf");
    const response = await request(server).post("/api/v1/auth/register").send({
      email,
      password: "correct-horse-1",
      displayName: "Nope",
      tenantName: "Nope",
      tenantSlug: uniqueSlug("nope"),
      timezone: "Europe/Istanbul",
      locale: "tr",
    });
    expect(response.status).toBe(403);
    expect(response.body.error.code).toBe("ORIGIN_REJECTED");
    const prisma = prismaClient();
    try {
      expect(await prisma.user.count({ where: { emailNormalized: email } })).toBe(0);
    } finally {
      await prisma.$disconnect();
    }
  });

  it("T47 rejects a reused and an expired password reset token", async () => {
    const owner = await onboard("replay");
    const forgot = await post(owner.agent, "/api/v1/auth/forgot-password", await csrf(owner.agent), {
      email: owner.email,
    });
    const token = forgot.body.data.resetToken as string;
    const first = await post(owner.agent, "/api/v1/auth/reset-password", await csrf(owner.agent), {
      token,
      password: "correct-horse-2",
    });
    expect(first.status).toBe(200);
    const replay = await post(owner.agent, "/api/v1/auth/reset-password", await csrf(owner.agent), {
      token,
      password: "correct-horse-3",
    });
    expect(replay.status).toBe(400);
    expect(replay.body.error.code).toBe("TOKEN_INVALID");

    const expiredUser = await onboard("expired-reset");
    const issued = await post(expiredUser.agent, "/api/v1/auth/forgot-password", await csrf(expiredUser.agent), {
      email: expiredUser.email,
    });
    const prisma = prismaClient();
    try {
      await prisma.passwordResetToken.updateMany({
        where: { userId: expiredUser.userId, usedAt: null },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });
    } finally {
      await prisma.$disconnect();
    }
    const expired = await post(expiredUser.agent, "/api/v1/auth/reset-password", await csrf(expiredUser.agent), {
      token: issued.body.data.resetToken,
      password: "correct-horse-3",
    });
    expect(expired.status).toBe(400);
  });

  async function onboard(label: string): Promise<{
    agent: TestAgent;
    email: string;
    csrf: string;
    sessionCookie: string;
    tenantId: string;
    userId: string;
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
    const loggedIn = await login(agent, email);
    const me = await agent.get("/api/v1/auth/me");
    expect(me.status).toBe(200);
    const membership = me.body.data.memberships[0] as { id: string; tenantId: string };
    return {
      agent,
      email,
      csrf: loggedIn.csrf,
      sessionCookie: loggedIn.sessionCookie,
      tenantId: membership.tenantId,
      userId: me.body.data.userId as string,
      membershipId: membership.id,
    };
  }
});

async function login(agent: TestAgent, email: string): Promise<{ csrf: string; sessionCookie: string }> {
  const response = await post(agent, "/api/v1/auth/login", await csrf(agent), {
    email,
    password: "correct-horse-1",
  });
  expect(response.status).toBe(200);
  return { csrf: response.body.data.csrfToken as string, sessionCookie: sessionCookie(response) };
}

async function csrf(agent: TestAgent): Promise<string> {
  const response = await agent.get("/api/v1/auth/csrf");
  expect(response.status).toBe(200);
  return response.body.data.csrfToken as string;
}

function post(agent: TestAgent, path: string, token: string, body: Record<string, unknown>) {
  return agent.post(path).set("Origin", ORIGIN).set("X-CSRF-Token", token).send(body);
}

function patch(agent: TestAgent, path: string, token: string, body: Record<string, unknown>) {
  return agent.patch(path).set("Origin", ORIGIN).set("X-CSRF-Token", token).send(body);
}

function sessionCookie(response: { headers: Record<string, string | string[] | undefined> }): string {
  const raw = response.headers["set-cookie"] ?? [];
  const cookies = Array.isArray(raw) ? raw : [raw];
  return cookies.find((cookie) => cookie.startsWith("sf_session="))?.split(";")[0] ?? "";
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
