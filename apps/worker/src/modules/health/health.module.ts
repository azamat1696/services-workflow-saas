import { Module } from "@nestjs/common";
import type { WorkerEnv } from "@serviceflow/config";

import { HealthController } from "./health.controller";
import { HealthService, WORKER_ENV } from "./health.service";

@Module({})
export class HealthModule {
  static register(env: WorkerEnv) {
    return {
      module: HealthModule,
      controllers: [HealthController],
      providers: [HealthService, { provide: WORKER_ENV, useValue: env }],
    };
  }
}
