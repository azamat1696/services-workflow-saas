import { randomUUID } from "node:crypto";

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
        note: "ServiceFlow P0 foundation marker. Domain tables start in P1.",
      },
    });
  } finally {
    await prisma.$disconnect();
  }
}
