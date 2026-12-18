import { randomUUID } from "node:crypto";

import { loadWebEnv } from "@serviceflow/config";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const env = loadWebEnv(process.env);
  const requestId = `req_${randomUUID()}`;
  try {
    const response = await fetch(`${env.NEXT_PUBLIC_API_URL}/health/live`, {
      cache: "no-store",
      signal: AbortSignal.timeout(2_000),
    });
    if (!response.ok) {
      return Response.json(
        { error: { code: "NOT_READY", message: "API is unavailable." }, requestId },
        { status: 503 },
      );
    }
  } catch {
    return Response.json(
      { error: { code: "NOT_READY", message: "API is unavailable." }, requestId },
      { status: 503 },
    );
  }
  return Response.json({ data: { status: "ok" }, meta: { requestId } });
}
