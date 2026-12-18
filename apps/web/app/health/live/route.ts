import { randomUUID } from "node:crypto";

export const dynamic = "force-dynamic";

export function GET(): Response {
  return Response.json({
    data: { status: "ok" },
    meta: { requestId: `req_${randomUUID()}` },
  });
}
