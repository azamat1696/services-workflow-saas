import { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";

import { ApiExceptionFilter } from "../../http/exception.filter";
import { HealthController } from "./health.controller";
import { HealthService } from "./health.service";

describe("HealthController", () => {
  let app: INestApplication;

  async function boot(report: {
    status: "ok" | "unavailable";
    checks: { mysql: "up" | "down"; redis: "up" | "down"; objectStorage: "up" | "down" };
  }): Promise<void> {
    const moduleRef = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [{ provide: HealthService, useValue: { check: async () => report } }],
    }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix("api/v1");
    app.useGlobalFilters(new ApiExceptionFilter());
    await app.init();
  }

  afterEach(async () => {
    await app.close();
  });

  it("returns a liveness envelope without dependency details", async () => {
    await boot({
      status: "ok",
      checks: { mysql: "up", redis: "up", objectStorage: "up" },
    });
    const response = await request(app.getHttpServer()).get("/api/v1/health/live").expect(200);
    expect(response.body.data).toEqual({ status: "ok" });
    expect(response.body.meta.requestId).toEqual(expect.any(String));
    expect(JSON.stringify(response.body)).not.toMatch(/password|CHANGE_|mysql:\/\//i);
  });

  it("returns 503 without connection details when a dependency is down", async () => {
    await boot({
      status: "unavailable",
      checks: { mysql: "down", redis: "up", objectStorage: "down" },
    });
    const response = await request(app.getHttpServer()).get("/api/v1/health/ready").expect(503);
    expect(response.body.error.code).toBe("NOT_READY");
    expect(response.body.error.details).toEqual({
      mysql: "down",
      redis: "up",
      objectStorage: "down",
    });
    expect(JSON.stringify(response.body)).not.toMatch(/password|CHANGE_|mysql:\/\//i);
  });
});
