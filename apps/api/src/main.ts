import "reflect-metadata";

import { NestFactory } from "@nestjs/core";
import { Logger } from "nestjs-pino";
import { loadApiEnv } from "@serviceflow/config";

import { AppModule } from "./app.module";
import { configureApp } from "./configure-app";
import { loadRootEnv } from "./load-env";

async function bootstrap(): Promise<void> {
  loadRootEnv();
  const env = loadApiEnv(process.env);
  const app = await NestFactory.create(AppModule.register(env), { bufferLogs: true });
  app.useLogger(app.get(Logger));
  configureApp(app, env);
  await app.listen(env.API_PORT, "127.0.0.1");
}

bootstrap().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "API failed to start";
  process.stderr.write(`${message}\n`);
  process.exit(1);
});
