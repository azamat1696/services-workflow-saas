import type { ReadyChecks, ReadyData } from "@serviceflow/contracts";

export function summarizeReadiness(checks: ReadyChecks): ReadyData {
  const ready =
    checks.mysql === "up" && checks.redis === "up" && checks.objectStorage === "up";
  return {
    status: ready ? "ok" : "unavailable",
    checks,
  };
}
