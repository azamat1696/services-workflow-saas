import { Controller, Get, HttpException, Req } from "@nestjs/common";
import { SkipThrottle } from "@nestjs/throttler";
import type { Request } from "express";

import { requestIdOf } from "../../request-id";
import { HealthService } from "./health.service";

@SkipThrottle()
@Controller("health")
export class HealthController {
  constructor(private readonly health: HealthService) {}

  @Get("live")
  live(@Req() req: Request) {
    return {
      data: { status: "ok" as const },
      meta: { requestId: requestIdOf(req) },
    };
  }

  @Get("ready")
  async ready(@Req() req: Request) {
    const report = await this.health.check();
    const requestId = requestIdOf(req);
    if (report.status !== "ok") {
      throw new HttpException(
        {
          error: {
            code: "NOT_READY",
            message: "One or more dependencies are unavailable.",
            details: report.checks,
          },
          requestId,
        },
        503,
      );
    }
    return { data: report, meta: { requestId } };
  }
}
