import { randomUUID } from "node:crypto";

import type { Request } from "express";

const SAFE_REQUEST_ID = /^[\w-]{8,80}$/;

export function resolveRequestId(header: string | undefined): string {
  if (header && SAFE_REQUEST_ID.test(header)) {
    return header;
  }
  return `req_${randomUUID()}`;
}

export function requestIdOf(req: Request): string {
  const id = "id" in req && typeof req.id === "string" ? req.id : undefined;
  if (id && id.length > 0) {
    return id;
  }
  return resolveRequestId(undefined);
}
