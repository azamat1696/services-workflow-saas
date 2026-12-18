import { Module } from "@nestjs/common";
import type { ApiEnv } from "@serviceflow/config";

import { HealthController } from "./health.controller";
import { API_ENV, HealthService } from "./health.service";

@Module({})
export class HealthModule {
  static register(env: ApiEnv) {
    return {
      module: HealthModule,
      controllers: [HealthController],
      providers: [HealthService, { provide: API_ENV, useValue: env }],
    };
  }
}
