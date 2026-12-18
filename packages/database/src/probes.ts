import { HeadBucketCommand, S3Client } from "@aws-sdk/client-s3";
import type { ProbeStatus } from "@serviceflow/contracts";
import Redis from "ioredis";

import { createPrismaClient } from "./client";

export async function probeMysql(databaseUrl: string): Promise<ProbeStatus> {
  const client = createPrismaClient(databaseUrl);
  try {
    await client.$queryRaw`SELECT 1`;
    return "up";
  } catch {
    return "down";
  } finally {
    await client.$disconnect().catch(() => undefined);
  }
}

export async function probeRedis(redisUrl: string): Promise<ProbeStatus> {
  const redis = new Redis(redisUrl, {
    connectTimeout: 2_000,
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,
    lazyConnect: true,
  });
  try {
    await redis.connect();
    const pong = await redis.ping();
    return pong === "PONG" ? "up" : "down";
  } catch {
    return "down";
  } finally {
    redis.disconnect();
  }
}

export async function probeObjectStorage(input: {
  endpoint: string;
  region: string;
  bucket: string;
  accessKey: string;
  secretKey: string;
}): Promise<ProbeStatus> {
  const client = new S3Client({
    region: input.region,
    endpoint: input.endpoint,
    forcePathStyle: true,
    credentials: {
      accessKeyId: input.accessKey,
      secretAccessKey: input.secretKey,
    },
    maxAttempts: 1,
  });
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 2_000);
  try {
    await client.send(new HeadBucketCommand({ Bucket: input.bucket }), {
      abortSignal: abort.signal,
    });
    return "up";
  } catch {
    return "down";
  } finally {
    clearTimeout(timer);
    client.destroy();
  }
}
