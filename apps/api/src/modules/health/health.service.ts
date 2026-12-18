import { Inject, Injectable } from "@nestjs/common";
import { summarizeReadiness } from "@serviceflow/application";
import type { ApiEnv } from "@serviceflow/config";
import type { ReadyData } from "@serviceflow/contracts";
import { probeMysql, probeObjectStorage, probeRedis } from "@serviceflow/database";

export const API_ENV = Symbol("API_ENV");

@Injectable()
export class HealthService {
  constructor(@Inject(API_ENV) private readonly env: ApiEnv) {}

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
