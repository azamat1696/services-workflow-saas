import { ConfigError } from "./errors";
import { loadApiEnv, loadWebEnv } from "./env";
import { LOG_REDACT_PATHS, redactSensitive } from "./redact";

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

describe("loadApiEnv", () => {
  it("accepts the local placeholder configuration", () => {
    const env = loadApiEnv(localEnv);
    expect(env.API_PORT).toBe(3001);
    expect(env.AI_ENABLED).toBe("false");
  });

  it("rejects production placeholders without echoing another secret", () => {
    const databaseUrl =
      "mysql://serviceflow:this-is-a-long-production-database-password@127.0.0.1:3306/serviceflow";
    expect.assertions(2);
    try {
      loadApiEnv({
        ...localEnv,
        NODE_ENV: "production",
        APP_ENV: "production",
        WEB_ORIGIN: "https://app.example.com",
        DATABASE_URL: databaseUrl,
        REDIS_URL: "redis://:this-is-a-long-production-redis-password@127.0.0.1:6379",
        EMAIL_PROVIDER: "smtp",
        WHATSAPP_PROVIDER: "meta",
        AI_PROVIDER: "openai",
      });
    } catch (error) {
      expect(error).toBeInstanceOf(ConfigError);
      const message = error instanceof Error ? error.message : String(error);
      expect(message).not.toContain("this-is-a-long-production-database-password");
    }
  });

  it("rejects fake providers in production", () => {
    expect(() =>
      loadApiEnv({
        ...localEnv,
        NODE_ENV: "production",
        APP_ENV: "production",
        WEB_ORIGIN: "https://app.example.com",
        DATABASE_URL:
          "mysql://serviceflow:this-is-a-long-production-database-password@127.0.0.1:3306/serviceflow",
        REDIS_URL: "redis://:this-is-a-long-production-redis-password@127.0.0.1:6379",
        SESSION_SECRET: "this-is-a-long-production-session-secret",
        TOKEN_ENCRYPTION_KEY: "this-is-a-long-production-token-key-value",
        S3_ACCESS_KEY: "this-is-a-long-production-access-key",
        S3_SECRET_KEY: "this-is-a-long-production-secret-key-value",
      }),
    ).toThrow(/fake email provider/);
  });
});

describe("loadWebEnv", () => {
  it("rejects database credentials in the web process", () => {
    expect(() =>
      loadWebEnv({
        NODE_ENV: "development",
        APP_ENV: "local",
        DATABASE_URL: "mysql://serviceflow:CHANGE_LOCAL_ONLY@127.0.0.1:3306/serviceflow",
      }),
    ).toThrow(/must not receive DATABASE_URL/);
  });

  it("defaults the local API URL when none is configured", () => {
    expect(loadWebEnv({ NODE_ENV: "development", APP_ENV: "local" }).NEXT_PUBLIC_API_URL).toBe(
      "http://127.0.0.1:3001/api/v1",
    );
  });
});

describe("redactSensitive", () => {
  it("redacts secret-bearing keys and keeps ordinary fields", () => {
    expect(redactSensitive("password", "hunter2")).toBe("[Redacted]");
    expect(redactSensitive("DATABASE_URL", "mysql://secret")).toBe("[Redacted]");
    expect(redactSensitive("summary", "Klima soğutmuyor")).toBe("Klima soğutmuyor");
  });

  it("covers authorization, cookie, and token paths used by the logger", () => {
    expect(LOG_REDACT_PATHS).toEqual(
      expect.arrayContaining([
        "req.headers.authorization",
        "req.headers.cookie",
        "res.headers['set-cookie']",
        "password",
        "token",
      ]),
    );
  });
});
