import { INestApplication, ValidationPipe } from "@nestjs/common";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import type { ApiEnv } from "@serviceflow/config";
import helmet from "helmet";

import { ApiExceptionFilter } from "./http/exception.filter";

export function configureApp(app: INestApplication, env: ApiEnv): void {
  app.setGlobalPrefix("api/v1");
  app.use(
    helmet({
      contentSecurityPolicy: env.APP_ENV === "production",
      frameguard: { action: "deny" },
      referrerPolicy: { policy: "no-referrer" },
    }),
  );
  app.enableCors({
    origin: env.WEB_ORIGIN,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Accept", "X-CSRF-Token", "Idempotency-Key", "X-Request-Id"],
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new ApiExceptionFilter());
  app.enableShutdownHooks();

  if (env.APP_ENV !== "production") {
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder()
        .setTitle("ServiceFlow API")
        .setDescription("P0 foundation contract. Domain routes arrive in later phases.")
        .setVersion("0.0.0")
        .build(),
    );
    SwaggerModule.setup("api/docs", app, document);
  }
}
