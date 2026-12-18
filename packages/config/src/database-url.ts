export type DatabaseCommand = "dev" | "deploy" | "seed" | "test";

const LOCAL_HOSTS = new Set(["127.0.0.1", "localhost", "mysql"]);
const ALLOWED_DATABASES = new Set(["serviceflow", "serviceflow_test", "serviceflow_shadow"]);

export function assertLocalDatabaseUrl(
  url: string,
  appEnv: string,
  purpose: DatabaseCommand,
): void {
  if (appEnv === "production") {
    throw new Error("Refusing database command while APP_ENV=production");
  }

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error("DATABASE_URL is not a valid URL");
  }

  if (parsed.protocol !== "mysql:") {
    throw new Error("DATABASE_URL must use the mysql protocol");
  }

  if (!LOCAL_HOSTS.has(parsed.hostname)) {
    throw new Error("Refusing non-local database host");
  }

  const name = parsed.pathname.replace(/^\//, "");
  if (purpose === "test" && name !== "serviceflow_test") {
    throw new Error("Tests require the serviceflow_test database");
  }
  if (!ALLOWED_DATABASES.has(name)) {
    throw new Error("Refusing unexpected database name");
  }
}

export function withDatabaseName(url: string, databaseName: string): string {
  const parsed = new URL(url);
  parsed.pathname = `/${databaseName}`;
  return parsed.toString();
}
