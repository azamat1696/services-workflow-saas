import "reflect-metadata";

import { writeFileSync } from "node:fs";
import { resolve } from "node:path";

import { NestFactory } from "@nestjs/core";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { loadApiEnv } from "@serviceflow/config";

import { AppModule } from "./app.module";
import { configureApp } from "./configure-app";

const localEnv = {
  NODE_ENV: "development",
  APP_ENV: "local",
  WEB_ORIGIN: "http://127.0.0.1:3000",
  DATABASE_URL: "mysql://serviceflow:CHANGE_LOCAL_ONLY@127.0.0.1:3306/serviceflow",
  REDIS_URL: "redis://:CHANGE_LOCAL_ONLY@127.0.0.1:6379",
  SESSION_SECRET: "CHANGE_ME",
  TOKEN_ENCRYPTION_KEY: "CHANGE_ME",
  S3_ENDPOINT: "http://127.0.0.1:9000",
  S3_REGION: "us-east-1",
  S3_BUCKET: "serviceflow-local",
  S3_ACCESS_KEY: "CHANGE_ME",
  S3_SECRET_KEY: "CHANGE_ME",
  EMAIL_PROVIDER: "fake",
  WHATSAPP_PROVIDER: "fake",
  AI_ENABLED: "false",
  AI_PROVIDER: "fake",
  LOG_LEVEL: "info",
};

async function main(): Promise<void> {
  const env = loadApiEnv(localEnv);
  const app = await NestFactory.create(AppModule.register(env), {
    logger: ["error", "warn"],
  });
  configureApp(app, env);
  const document = SwaggerModule.createDocument(
    app,
    new DocumentBuilder().setTitle("ServiceFlow API").setVersion("0.0.0").build(),
  );
  const target = resolve(__dirname, "../../../docs/openapi.json");
  const json = `${JSON.stringify(document, null, 2)}\n`;
  if (process.argv.includes("--check")) {
    const { readFileSync } = await import("node:fs");
    const current = readFileSync(target, "utf8");
    if (current !== json) {
      process.stderr.write("OpenAPI drift detected. Run pnpm openapi:generate.\n");
      process.exit(1);
    }
  } else {
    writeFileSync(target, json);
  }
  await app.close();
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "OpenAPI generation failed";
  process.stderr.write(`${message}\n`);
  process.exit(1);
});
