import { z } from "zod";

import { formatConfigIssues, ConfigError } from "./errors";

const PLACEHOLDERS = new Set(["CHANGE_ME", "CHANGE_LOCAL_ONLY"]);

const appEnvSchema = z.enum(["local", "test", "staging", "production"]);
const nodeEnvSchema = z.enum(["development", "test", "production"]).default("development");
const logLevelSchema = z.enum(["fatal", "error", "warn", "info", "debug", "trace"]).default("info");

function emptyToUndefined(value: unknown): unknown {
  if (value === undefined || value === "") {
    return undefined;
  }
  return value;
}

const portSchema = (fallback: number) =>
  z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(1).max(65535).default(fallback),
  );

const serviceEnvShape = {
  NODE_ENV: nodeEnvSchema,
  APP_ENV: appEnvSchema,
  WEB_ORIGIN: z.string().url(),
  DATABASE_URL: z.string().min(1),
  SHADOW_DATABASE_URL: z.string().min(1).optional(),
  REDIS_URL: z.string().min(1),
  SESSION_SECRET: z.string().min(8),
  TOKEN_ENCRYPTION_KEY: z.string().min(8),
  S3_ENDPOINT: z.string().url(),
  S3_REGION: z.string().min(1),
  S3_BUCKET: z.string().min(1).max(63),
  S3_ACCESS_KEY: z.string().min(1),
  S3_SECRET_KEY: z.string().min(1),
  EMAIL_PROVIDER: z.enum(["fake", "smtp"]),
  WHATSAPP_PROVIDER: z.enum(["fake", "meta"]),
  AI_ENABLED: z.enum(["true", "false"]),
  AI_PROVIDER: z.enum(["fake", "openai"]),
  OPENAI_API_KEY: z.string().optional().default(""),
  AI_MODEL: z.string().optional().default(""),
  LANGSMITH_TRACING: z.enum(["true", "false"]).default("false"),
  LANGSMITH_API_KEY: z.string().optional().default(""),
  LANGSMITH_PROJECT: z.string().optional().default(""),
  PUBLIC_LINK_TTL_HOURS: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().positive().max(24 * 30).default(72),
  ),
  LOG_LEVEL: logLevelSchema,
};

export const apiEnvSchema = z.object({
  ...serviceEnvShape,
  API_PORT: portSchema(3001),
}).superRefine(refineServiceEnv);

export const workerEnvSchema = z.object({
  ...serviceEnvShape,
  WORKER_PORT: portSchema(3002),
}).superRefine(refineServiceEnv);

const FORBIDDEN_WEB_KEYS = [
  "DATABASE_URL",
  "SHADOW_DATABASE_URL",
  "REDIS_URL",
  "SESSION_SECRET",
  "TOKEN_ENCRYPTION_KEY",
  "S3_ACCESS_KEY",
  "S3_SECRET_KEY",
  "OPENAI_API_KEY",
  "LANGSMITH_API_KEY",
  "MYSQL_PASSWORD",
  "MYSQL_ROOT_PASSWORD",
] as const;

export const webEnvSchema = z.object({
  NODE_ENV: nodeEnvSchema,
  APP_ENV: appEnvSchema.default("local"),
  NEXT_PUBLIC_API_URL: z.preprocess(emptyToUndefined, z.string().url().optional()),
});

export type ApiEnv = z.infer<typeof apiEnvSchema>;
export type WorkerEnv = z.infer<typeof workerEnvSchema>;
export type WebEnv = z.infer<typeof webEnvSchema> & {
  NEXT_PUBLIC_API_URL: string;
};

function refineServiceEnv(
  env: {
    APP_ENV: string;
    NODE_ENV: string;
    WEB_ORIGIN: string;
    DATABASE_URL: string;
    REDIS_URL: string;
    SESSION_SECRET: string;
    TOKEN_ENCRYPTION_KEY: string;
    S3_ACCESS_KEY: string;
    S3_SECRET_KEY: string;
    EMAIL_PROVIDER: string;
    WHATSAPP_PROVIDER: string;
    AI_PROVIDER: string;
    AI_ENABLED: string;
    OPENAI_API_KEY: string;
    LANGSMITH_TRACING: string;
    LANGSMITH_API_KEY: string;
  },
  ctx: z.RefinementCtx,
): void {
  if (env.APP_ENV !== "production") {
    return;
  }

  if (env.NODE_ENV !== "production") {
    ctx.addIssue({
      code: "custom",
      path: ["NODE_ENV"],
      message: "Production APP_ENV requires NODE_ENV=production",
    });
  }

  if (!env.WEB_ORIGIN.startsWith("https://")) {
    ctx.addIssue({
      code: "custom",
      path: ["WEB_ORIGIN"],
      message: "Production WEB_ORIGIN must use https",
    });
  }

  for (const [path, value] of [
    ["SESSION_SECRET", env.SESSION_SECRET],
    ["TOKEN_ENCRYPTION_KEY", env.TOKEN_ENCRYPTION_KEY],
    ["S3_ACCESS_KEY", env.S3_ACCESS_KEY],
    ["S3_SECRET_KEY", env.S3_SECRET_KEY],
  ] as const) {
    rejectPlaceholder(path, value, ctx);
  }

  rejectPlaceholder("DATABASE_URL", passwordOf(env.DATABASE_URL), ctx);
  rejectPlaceholder("REDIS_URL", passwordOf(env.REDIS_URL), ctx);

  if (env.EMAIL_PROVIDER === "fake") {
    ctx.addIssue({
      code: "custom",
      path: ["EMAIL_PROVIDER"],
      message: "Production rejects the fake email provider",
    });
  }
  if (env.WHATSAPP_PROVIDER === "fake") {
    ctx.addIssue({
      code: "custom",
      path: ["WHATSAPP_PROVIDER"],
      message: "Production rejects the fake WhatsApp provider",
    });
  }
  if (env.AI_PROVIDER === "fake") {
    ctx.addIssue({
      code: "custom",
      path: ["AI_PROVIDER"],
      message: "Production rejects the fake AI provider",
    });
  }
  if (env.LANGSMITH_TRACING === "true") {
    ctx.addIssue({
      code: "custom",
      path: ["LANGSMITH_TRACING"],
      message: "Production tracing stays off until a privacy review",
    });
  }
  if (env.AI_ENABLED === "true") {
    rejectPlaceholder("OPENAI_API_KEY", env.OPENAI_API_KEY, ctx);
  }
  if (env.LANGSMITH_API_KEY.length > 0) {
    rejectPlaceholder("LANGSMITH_API_KEY", env.LANGSMITH_API_KEY, ctx);
  }
}

function rejectPlaceholder(path: string, value: string, ctx: z.RefinementCtx): void {
  if (PLACEHOLDERS.has(value) || value.length < 32) {
    ctx.addIssue({
      code: "custom",
      path: [path],
      message: "Production secret must be a non-placeholder value of at least 32 characters",
    });
  }
}

function passwordOf(url: string): string {
  try {
    return decodeURIComponent(new URL(url).password);
  } catch {
    return "";
  }
}

function parseOrThrow<T>(schema: z.ZodType<T>, source: unknown): T {
  const parsed = schema.safeParse(source);
  if (!parsed.success) {
    throw new ConfigError(formatConfigIssues(parsed.error));
  }
  return parsed.data;
}

export function loadApiEnv(source: Record<string, string | undefined>): ApiEnv {
  return parseOrThrow(apiEnvSchema, source);
}

export function loadWorkerEnv(source: Record<string, string | undefined>): WorkerEnv {
  return parseOrThrow(workerEnvSchema, source);
}

export function loadWebEnv(source: Record<string, string | undefined>): WebEnv {
  for (const key of FORBIDDEN_WEB_KEYS) {
    const value = source[key];
    if (typeof value === "string" && value.length > 0) {
      throw new ConfigError(`Web process must not receive ${key}`);
    }
  }

  const parsed = parseOrThrow(webEnvSchema, source);
  const apiUrl =
    parsed.NEXT_PUBLIC_API_URL ??
    (parsed.APP_ENV === "local" || parsed.APP_ENV === "test"
      ? "http://127.0.0.1:3001/api/v1"
      : undefined);

  if (!apiUrl) {
    throw new ConfigError("NEXT_PUBLIC_API_URL is required outside local development");
  }

  if (parsed.APP_ENV === "production" && !apiUrl.startsWith("https://")) {
    throw new ConfigError("Production NEXT_PUBLIC_API_URL must use https");
  }

  return { ...parsed, NEXT_PUBLIC_API_URL: apiUrl };
}
