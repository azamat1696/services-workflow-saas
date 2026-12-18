import { execFileSync } from "node:child_process";
import { resolve } from "node:path";

import { assertLocalDatabaseUrl, withDatabaseName } from "@serviceflow/config";

import { loadRootEnv } from "./load-env";

loadRootEnv();

const command = process.argv[2];
const appEnv = process.env.APP_ENV ?? "local";
const databaseUrl = process.env.DATABASE_URL;

function requireDatabaseUrl(): string {
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required");
  }
  return databaseUrl;
}

function runPrisma(args: string[], url: string): void {
  execFileSync("prisma", args, {
    cwd: resolve(__dirname, ".."),
    env: { ...process.env, DATABASE_URL: url, APP_ENV: appEnv },
    stdio: "inherit",
  });
}

async function main(): Promise<void> {
  if (command === "generate") {
    const url =
      databaseUrl ?? "mysql://serviceflow:CHANGE_LOCAL_ONLY@127.0.0.1:3306/serviceflow";
    assertLocalDatabaseUrl(url, appEnv === "production" ? appEnv : "local", "dev");
    runPrisma(["generate"], url);
    return;
  }

  if (command === "dev") {
    const url = requireDatabaseUrl();
    assertLocalDatabaseUrl(url, appEnv, "dev");
    runPrisma(["migrate", "dev"], url);
    return;
  }

  if (command === "deploy") {
    const url = requireDatabaseUrl();
    assertLocalDatabaseUrl(url, appEnv, "deploy");
    runPrisma(["migrate", "deploy"], url);
    return;
  }

  if (command === "seed") {
    const { seedFoundation } = await import("./seed");
    await seedFoundation(requireDatabaseUrl(), appEnv);
    return;
  }

  if (command === "ensure-bucket") {
    const endpoint = process.env.S3_ENDPOINT;
    const region = process.env.S3_REGION;
    const bucket = process.env.S3_BUCKET;
    const accessKey = process.env.S3_ACCESS_KEY;
    const secretKey = process.env.S3_SECRET_KEY;
    if (!endpoint || !region || !bucket || !accessKey || !secretKey) {
      throw new Error("Object storage configuration is incomplete");
    }
    const { ensureBucket } = await import("./ensure-bucket");
    await ensureBucket({ appEnv, endpoint, region, bucket, accessKey, secretKey });
    return;
  }

  if (command === "prepare-test") {
    const url = withDatabaseName(requireDatabaseUrl(), "serviceflow_test");
    assertLocalDatabaseUrl(url, appEnv === "production" ? appEnv : "test", "test");
    runPrisma(["migrate", "deploy"], url);
    const { seedFoundation } = await import("./seed");
    await seedFoundation(url, "test");
    const endpoint = process.env.S3_ENDPOINT;
    const region = process.env.S3_REGION;
    const bucket = process.env.S3_BUCKET;
    const accessKey = process.env.S3_ACCESS_KEY;
    const secretKey = process.env.S3_SECRET_KEY;
    if (!endpoint || !region || !bucket || !accessKey || !secretKey) {
      throw new Error("Object storage configuration is incomplete");
    }
    const { ensureBucket } = await import("./ensure-bucket");
    await ensureBucket({
      appEnv: "test",
      endpoint,
      region,
      bucket,
      accessKey,
      secretKey,
    });
    return;
  }

  throw new Error("Unknown database command");
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "Database command failed";
  process.stderr.write(`${message}\n`);
  process.exit(1);
});
