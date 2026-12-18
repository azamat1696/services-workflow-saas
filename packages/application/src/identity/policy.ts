import { IdentityError } from "./errors";

export type MembershipRole = "OWNER" | "MANAGER" | "DISPATCHER" | "TECHNICIAN" | "FINANCE";
export type MembershipStatus = "INVITED" | "ACTIVE" | "DISABLED";

export function assertOwnerChange(input: {
  activeOwnerCount: number;
  currentRole: MembershipRole;
  nextRole: MembershipRole;
  nextStatus: MembershipStatus;
}): void {
  const removesOwner =
    input.currentRole === "OWNER" &&
    (input.nextRole !== "OWNER" || input.nextStatus !== "ACTIVE");
  if (removesOwner && input.activeOwnerCount <= 1) {
    throw new IdentityError("LAST_OWNER", 409, "The last owner cannot be removed or demoted.");
  }
}

export function assertCanAssignRole(actorRole: MembershipRole, nextRole: MembershipRole): void {
  if (actorRole !== "OWNER") {
    throw new IdentityError("FORBIDDEN", 403, "Only an owner can change membership.");
  }
  if (nextRole === "OWNER" && actorRole !== "OWNER") {
    throw new IdentityError("FORBIDDEN", 403, "Only an owner can assign another owner.");
  }
}
