import { Inject, Injectable, Module, type OnModuleDestroy } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { IdentityService, OperationsService } from "@serviceflow/application";
import type { ApiEnv } from "@serviceflow/config";
import { createIdentityStore, createOperationsStore, createPrismaClient } from "@serviceflow/database";

import { API_ENV } from "../health/health.service";
import { IdentityController } from "./identity.controller";
import { CsrfGuard, SessionGuard } from "./identity.guard";
import { IDENTITY, IDENTITY_PRISMA } from "./identity.tokens";
import { OperationsController } from "../operations/operations.controller";
import { OPERATIONS } from "../operations/operations.tokens";

@Injectable()
class DisconnectPrisma implements OnModuleDestroy {
  constructor(@Inject(IDENTITY_PRISMA) private readonly prisma: { $disconnect(): Promise<void> }) {}

  async onModuleDestroy(): Promise<void> {
    await this.prisma.$disconnect();
  }
}

@Module({})
export class IdentityModule {
  static register(env: ApiEnv) {
    const prisma = createPrismaClient(env.DATABASE_URL);
    const identity = new IdentityService(createIdentityStore(prisma), env.APP_ENV);
    const operations = new OperationsService(createOperationsStore(prisma));
    return {
      module: IdentityModule,
      controllers: [IdentityController, OperationsController],
      providers: [
        DisconnectPrisma,
        { provide: IDENTITY_PRISMA, useValue: prisma },
        { provide: IDENTITY, useValue: identity },
        { provide: OPERATIONS, useValue: operations },
        { provide: API_ENV, useValue: env },
        { provide: APP_GUARD, useClass: CsrfGuard },
        { provide: APP_GUARD, useClass: SessionGuard },
      ],
    };
  }
}
