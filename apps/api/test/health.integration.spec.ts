import { INestApplication } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { loadApiEnv, withDatabaseName } from "@serviceflow/config";
import { createPrismaClient } from "@serviceflow/database";
import request from "supertest";

import { AppModule } from "../src/app.module";
import { configureApp } from "../src/configure-app";
import { loadRootEnv } from "../src/load-env";

describe("health integration", () => {
  let app: INestApplication;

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
  });

  afterAll(async () => {
    await app.close();
  });

  it("reports live and ready against MySQL, Redis, and object storage", async () => {
    const live = await request(app.getHttpServer()).get("/api/v1/health/live").expect(200);
    expect(live.body.data.status).toBe("ok");

    const ready = await request(app.getHttpServer()).get("/api/v1/health/ready").expect(200);
    expect(ready.body.data).toEqual({
      status: "ok",
      checks: { mysql: "up", redis: "up", objectStorage: "up" },
    });
    const serialized = JSON.stringify(ready.body);
    expect(serialized).not.toMatch(/CHANGE_ME|CHANGE_LOCAL_ONLY|mysql:\/\/|redis:\/\//);

    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl) {
      throw new Error("DATABASE_URL missing after setup");
    }
    const prisma = createPrismaClient(databaseUrl);
    try {
      const marker = await prisma.foundationMarker.findUnique({
        where: { key: "p0-foundation" },
      });
      expect(marker?.key).toBe("p0-foundation");
      const columns = await prisma.$queryRaw<Array<{ COLLATION_NAME: string }>>`
        SELECT COLLATION_NAME
        FROM information_schema.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = 'foundation_markers'
          AND COLUMN_NAME = 'id'
      `;
      expect(columns[0]?.COLLATION_NAME).toBe("ascii_bin");
    } finally {
      await prisma.$disconnect();
    }
  });
});
