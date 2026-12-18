import "reflect-metadata";

import { ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { loadWorkerEnv } from "@serviceflow/config";
import helmet from "helmet";
import { Logger } from "nestjs-pino";

import { AppModule } from "./app.module";
import { ApiExceptionFilter } from "./http/exception.filter";
import { loadRootEnv } from "./load-env";
import { processorNames } from "./processors/registry";

async function bootstrap(): Promise<void> {
  loadRootEnv();
  const env = loadWorkerEnv(process.env);
  const app = await NestFactory.create(AppModule.register(env), { bufferLogs: true });
  app.useLogger(app.get(Logger));
  app.setGlobalPrefix("api/v1");
  app.use(
    helmet({
      contentSecurityPolicy: env.APP_ENV === "production",
      frameguard: { action: "deny" },
      referrerPolicy: { policy: "no-referrer" },
    }),
  );
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new ApiExceptionFilter());
  app.enableShutdownHooks();
  if (processorNames.length === 0) {
    process.stdout.write("Queue processors are not loaded. They start in P5.\n");
  }
  await app.listen(env.WORKER_PORT, "127.0.0.1");
}

bootstrap().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "Worker failed to start";
  process.stderr.write(`${message}\n`);
  process.exit(1);
});
