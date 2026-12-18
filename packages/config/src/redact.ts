export const LOG_REDACT_PATHS = [
  "req.headers.authorization",
  "req.headers.cookie",
  "req.headers['x-csrf-token']",
  "res.headers['set-cookie']",
  "password",
  "passwordHash",
  "token",
  "tokenHash",
  "secret",
  "secretKey",
  "accessKey",
  "apiKey",
  "*.password",
  "*.passwordHash",
  "*.token",
  "*.tokenHash",
  "*.secret",
  "*.secretKey",
  "*.accessKey",
  "*.apiKey",
  "*.authorization",
  "*.cookie",
];

const SENSITIVE_KEY = /password|secret|token|authorization|cookie|api[-_]?key|database_url|redis_url|accesskey/i;

export function redactSensitive(key: string, value: unknown): unknown {
  if (SENSITIVE_KEY.test(key)) {
    return "[Redacted]";
  }
  return value;
}
