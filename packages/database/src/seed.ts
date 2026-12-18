import { randomUUID } from "node:crypto";

import { hashPassword } from "@serviceflow/application";
import { assertLocalDatabaseUrl } from "@serviceflow/config";

import { createPrismaClient } from "./client";

const FOUNDATION_KEY = "p0-foundation";

export async function seedFoundation(databaseUrl: string, appEnv: string): Promise<void> {
  assertLocalDatabaseUrl(databaseUrl, appEnv, "seed");
  const prisma = createPrismaClient(databaseUrl);
  try {
    await prisma.foundationMarker.upsert({
      where: { key: FOUNDATION_KEY },
      update: {},
      create: {
        id: randomUUID(),
        key: FOUNDATION_KEY,
        note: "ServiceFlow foundation marker.",
      },
    });
    await seedDemoTenants(prisma, appEnv);
  } finally {
    await prisma.$disconnect();
  }
}

const DEMO_PASSWORD = "local-only-demo-password";

async function seedDemoTenants(
  prisma: ReturnType<typeof createPrismaClient>,
  appEnv: string,
): Promise<void> {
  const passwordHash = await hashPassword(DEMO_PASSWORD, appEnv);
  const now = new Date();
  const demos = [
    {
      slug: "demo-klima-a",
      name: "Demo Klima A",
      email: "owner.a@demo.serviceflow.test",
      displayName: "Owner A",
    },
    {
      slug: "demo-klima-b",
      name: "Demo Klima B",
      email: "owner.b@demo.serviceflow.test",
      displayName: "Owner B",
    },
  ];
  for (const demo of demos) {
    const existing = await prisma.user.findUnique({ where: { emailNormalized: demo.email } });
    if (existing) {
      continue;
    }
    const tenantId = randomUUID();
    const userId = randomUUID();
    await prisma.tenant.create({
      data: {
        id: tenantId,
        slug: demo.slug,
        name: demo.name,
        status: "ACTIVE",
        timezone: "Europe/Istanbul",
        locale: "tr",
        defaultCurrency: "TRY",
        settings: {},
        createdAt: now,
        updatedAt: now,
      },
    });
    await prisma.user.create({
      data: {
        id: userId,
        emailNormalized: demo.email,
        passwordHash,
        status: "ACTIVE",
        displayName: demo.displayName,
        emailVerifiedAt: now,
        createdAt: now,
        updatedAt: now,
      },
    });
    await prisma.membership.create({
      data: {
        id: randomUUID(),
        tenantId,
        userId,
        role: "OWNER",
        status: "ACTIVE",
        joinedAt: now,
        createdAt: now,
        updatedAt: now,
      },
    });
  }
  await seedDemoCustomers(prisma, now);
}

async function seedDemoCustomers(prisma: ReturnType<typeof createPrismaClient>, now: Date): Promise<void> {
  const demos = [
    { slug: "demo-klima-a", mark: "A", phone: "90555000000" },
    { slug: "demo-klima-b", mark: "B", phone: "90555100000" },
  ];
  for (const demo of demos) {
    const tenant = await prisma.tenant.findUnique({ where: { slug: demo.slug } });
    if (!tenant) {
      continue;
    }
    const existing = await prisma.customer.count({ where: { tenantId: tenant.id } });
    if (existing > 0) {
      continue;
    }
    const serviceTypeId = randomUUID();
    await prisma.serviceType.create({
      data: {
        id: serviceTypeId,
        tenantId: tenant.id,
        name: "Arıza",
        code: "ariza",
        defaultDurationMinutes: 60,
        createdAt: now,
        updatedAt: now,
      },
    });
    for (const [index, person] of ["Deniz", "Ege", "Lale"].entries()) {
      const customerId = randomUUID();
      const addressId = randomUUID();
      await prisma.customer.create({
        data: {
          id: customerId,
          tenantId: tenant.id,
          type: "PERSON",
          name: `${person} ${demo.mark}`,
          phoneNormalized: `${demo.phone}${index}`,
          createdAt: now,
          updatedAt: now,
        },
      });
      await prisma.customerAddress.create({
        data: {
          id: addressId,
          tenantId: tenant.id,
          customerId,
          label: "Ev",
          addressLine: `Demo sokak ${index + 1}`,
          city: "İstanbul",
          countryCode: "TR",
          createdAt: now,
          updatedAt: now,
        },
      });
      await prisma.device.create({
        data: {
          id: randomUUID(),
          tenantId: tenant.id,
          customerId,
          addressId,
          serviceTypeId,
          brand: "DemoKlima",
          model: "A1",
          createdAt: now,
          updatedAt: now,
        },
      });
    }
  }
}
