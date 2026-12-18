import { Inject, Injectable } from "@nestjs/common";
import { summarizeReadiness } from "@serviceflow/application";
import type { ReadyData } from "@serviceflow/contracts";
import type { WorkerEnv } from "@serviceflow/config";
import { probeMysql, probeObjectStorage, probeRedis } from "@serviceflow/database";

export const WORKER_ENV = Symbol("WORKER_ENV");

@Injectable()
export class HealthService {
  constructor(@Inject(WORKER_ENV) private readonly env: WorkerEnv) {}

  async check(): Promise<ReadyData> {
    const [mysql, redis, objectStorage] = await Promise.all([
      probeMysql(this.env.DATABASE_URL),
      probeRedis(this.env.REDIS_URL),
      probeObjectStorage({
        endpoint: this.env.S3_ENDPOINT,
        region: this.env.S3_REGION,
        bucket: this.env.S3_BUCKET,
        accessKey: this.env.S3_ACCESS_KEY,
        secretKey: this.env.S3_SECRET_KEY,
      }),
    ]);
    return summarizeReadiness({ mysql, redis, objectStorage });
  }
}
