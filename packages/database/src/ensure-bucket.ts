import { CreateBucketCommand, HeadBucketCommand, S3Client } from "@aws-sdk/client-s3";

export async function ensureBucket(input: {
  appEnv: string;
  endpoint: string;
  region: string;
  bucket: string;
  accessKey: string;
  secretKey: string;
}): Promise<void> {
  if (input.appEnv !== "local" && input.appEnv !== "test") {
    throw new Error("Bucket bootstrap is only allowed for local and test");
  }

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

  try {
    try {
      await client.send(new HeadBucketCommand({ Bucket: input.bucket }));
      return;
    } catch {
      await client.send(new CreateBucketCommand({ Bucket: input.bucket }));
    }
  } finally {
    client.destroy();
  }
}
