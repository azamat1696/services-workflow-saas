import { Controller, Get, HttpException, Req } from "@nestjs/common";
import { ApiOkResponse, ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";
import { SkipThrottle } from "@nestjs/throttler";
import type { Request } from "express";

import { Public } from "../identity/public";
import { requestIdOf } from "../../request-id";
import { HealthService } from "./health.service";

@ApiTags("ops")
@SkipThrottle()
@Public()
@Controller("health")
export class HealthController {
  constructor(private readonly health: HealthService) {}

  @Get("live")
  @ApiOperation({ summary: "Process liveness. No dependency details." })
  @ApiOkResponse({ description: "Process is alive." })
  live(@Req() req: Request) {
    return {
      data: { status: "ok" as const },
      meta: { requestId: requestIdOf(req) },
    };
  }

  @Get("ready")
  @ApiOperation({ summary: "MySQL, Redis, and object storage readiness." })
  @ApiOkResponse({ description: "MySQL, Redis, and object storage are reachable." })
  @ApiResponse({ status: 503, description: "A dependency is unavailable." })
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
    return {
      data: report,
      meta: { requestId },
    };
  }
}
