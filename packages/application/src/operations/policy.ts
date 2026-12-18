import type { MembershipRole } from "../identity/policy";
import { OperationsError } from "./errors";

const CUSTOMER_WRITE = new Set<MembershipRole>(["OWNER", "MANAGER", "DISPATCHER"]);
const CATALOG_WRITE = new Set<MembershipRole>(["OWNER", "MANAGER"]);
const CATALOG_READ = new Set<MembershipRole>(["OWNER", "MANAGER", "DISPATCHER", "TECHNICIAN"]);

export type CustomerVisibility = "full" | "minimal" | "hidden";

export function assertCanWriteCustomers(role: MembershipRole): void {
  if (!CUSTOMER_WRITE.has(role)) {
    throw new OperationsError("FORBIDDEN", 403, "This role cannot change customers.");
  }
}

export function customerVisibility(role: MembershipRole): CustomerVisibility {
  if (role === "OWNER" || role === "MANAGER" || role === "DISPATCHER") {
    return "full";
  }
  if (role === "FINANCE") {
    return "minimal";
  }
  return "hidden";
}

export function assertCanWriteCatalog(role: MembershipRole): void {
  if (!CATALOG_WRITE.has(role)) {
    throw new OperationsError("FORBIDDEN", 403, "This role cannot change service types.");
  }
}

export function assertCanReadCatalog(role: MembershipRole): void {
  if (!CATALOG_READ.has(role)) {
    throw new OperationsError("FORBIDDEN", 403, "This role cannot read service types.");
  }
}

export function formatWorkOrderNumber(value: number): string {
  if (!Number.isInteger(value) || value < 1) {
    throw new OperationsError("SEQUENCE_INVALID", 500, "Work order sequence is invalid.");
  }
  return `SF-${String(value).padStart(6, "0")}`;
}

const REQUEST_EDGES: Record<string, readonly string[]> = {
  NEW: ["NEEDS_INFO", "READY", "REJECTED"],
  NEEDS_INFO: ["NEW", "READY", "REJECTED"],
  READY: ["NEEDS_INFO", "REJECTED"],
  CONVERTED: [],
  REJECTED: [],
};

export function assertRequestTransition(from: string, to: string): void {
  if (!REQUEST_EDGES[from]?.includes(to)) {
    throw new OperationsError("REQUEST_INVALID_TRANSITION", 409, "The request cannot move to that state.");
  }
}
