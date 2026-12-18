import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import type { ApiEnv } from "@serviceflow/config";
import { LOG_REDACT_PATHS } from "@serviceflow/config";
import { LoggerModule } from "nestjs-pino";

import { HealthModule } from "./modules/health/health.module";
import { IdentityModule } from "./modules/identity/identity.module";
import { resolveRequestId } from "./request-id";

@Module({})
export class AppModule {
  static register(env: ApiEnv) {
    return {
      module: AppModule,
      imports: [
        LoggerModule.forRoot({
          pinoHttp: {
            level: env.LOG_LEVEL,
            redact: { paths: [...LOG_REDACT_PATHS], censor: "[Redacted]" },
            genReqId: (req, res) => {
              const header = req.headers["x-request-id"];
              const requestId = resolveRequestId(typeof header === "string" ? header : undefined);
              res.setHeader("x-request-id", requestId);
              return requestId;
            },
            customSuccessMessage: () => "request completed",
            customErrorMessage: () => "request failed",
          },
        }),
        ThrottlerModule.forRoot({
          throttlers: [{ ttl: 60_000, limit: 120 }],
        }),
        HealthModule.register(env),
        IdentityModule.register(env),
      ],
      providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
    };
  }
}
