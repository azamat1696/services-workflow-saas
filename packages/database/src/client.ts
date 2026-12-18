import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "@prisma/client";

export function createPrismaClient(databaseUrl: string): PrismaClient {
  const parsed = new URL(databaseUrl);
  const database = parsed.pathname.replace(/^\//, "");
  const port = parsed.port.length > 0 ? Number(parsed.port) : 3306;
  const adapter = new PrismaMariaDb({
    host: parsed.hostname,
    port,
    user: decodeURIComponent(parsed.username),
    password: decodeURIComponent(parsed.password),
    database,
    connectionLimit: 5,
    connectTimeout: 2_000,
  });
  return new PrismaClient({ adapter });
}
