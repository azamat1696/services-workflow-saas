import type { MembershipRole, MembershipStatus } from "./policy";

export interface MembershipRecord {
  id: string;
  tenantId: string;
  userId: string;
  role: MembershipRole;
  status: MembershipStatus;
  tenantName: string;
  tenantSlug: string;
}

export interface UserRecord {
  id: string;
  emailNormalized: string;
  passwordHash: string;
  status: "ACTIVE" | "DISABLED";
  displayName: string;
  emailVerifiedAt: Date | null;
}

export interface SessionRecord {
  id: string;
  userId: string;
  csrfTokenHash: string;
  activeTenantId: string | null;
  expiresAt: Date;
  idleExpiresAt: Date;
  revokedAt: Date | null;
}

export interface TenantSettingsRecord {
  id: string;
  name: string;
  slug: string;
  timezone: string;
  locale: string;
  defaultCurrency: string;
  version: number;
  status: "ACTIVE" | "SUSPENDED";
}

export interface IdentityStore {
  findUserByEmail(emailNormalized: string): Promise<UserRecord | null>;
  findUserById(userId: string): Promise<UserRecord | null>;
  findTenantBySlug(slug: string): Promise<{ id: string } | null>;
  createOwnerOnboarding(input: {
    tenantId: string;
    userId: string;
    membershipId: string;
    verificationId: string;
    slug: string;
    tenantName: string;
    timezone: string;
    locale: string;
    defaultCurrency: string;
    emailNormalized: string;
    passwordHash: string;
    displayName: string;
    verificationTokenHash: string;
    verificationExpiresAt: Date;
    now: Date;
  }): Promise<void>;
  consumeEmailVerification(tokenHash: string, now: Date): Promise<boolean>;
  createSession(input: {
    id: string;
    userId: string;
    tokenHash: string;
    csrfTokenHash: string;
    activeTenantId: string | null;
    expiresAt: Date;
    idleExpiresAt: Date;
    now: Date;
  }): Promise<void>;
  findSession(tokenHash: string): Promise<SessionRecord | null>;
  touchSession(id: string, idleExpiresAt: Date): Promise<void>;
  revokeSession(id: string, now: Date): Promise<void>;
  revokeUserSessions(userId: string, now: Date): Promise<void>;
  replaceSessionCsrf(id: string, csrfTokenHash: string): Promise<void>;
  listMemberships(userId: string): Promise<MembershipRecord[]>;
  listTenantMembers(tenantId: string): Promise<MembershipRecord[]>;
  findMembership(tenantId: string, membershipId: string): Promise<MembershipRecord | null>;
  findActiveMembership(tenantId: string, userId: string): Promise<MembershipRecord | null>;
  countActiveOwners(tenantId: string): Promise<number>;
  updateMembership(input: {
    tenantId: string;
    membershipId: string;
    role: MembershipRole;
    status: MembershipStatus;
    now: Date;
  }): Promise<void>;
  createInvite(input: {
    id: string;
    tenantId: string;
    emailNormalized: string;
    role: MembershipRole;
    tokenHash: string;
    expiresAt: Date;
    invitedByMembershipId: string;
    now: Date;
  }): Promise<void>;
  findInviteByHash(tokenHash: string): Promise<{
    id: string;
    tenantId: string;
    emailNormalized: string;
    role: MembershipRole;
    expiresAt: Date;
    acceptedAt: Date | null;
  } | null>;
  completeInvite(input: {
    inviteId: string;
    tenantId: string;
    role: MembershipRole;
    now: Date;
    existingUserId: string | null;
    newUser: { id: string; emailNormalized: string; passwordHash: string; displayName: string } | null;
    membershipId: string;
  }): Promise<void>;
  createPasswordReset(input: {
    id: string;
    userId: string;
    tokenHash: string;
    expiresAt: Date;
    now: Date;
  }): Promise<void>;
  consumePasswordReset(input: {
    tokenHash: string;
    passwordHash: string;
    now: Date;
  }): Promise<string | null>;
  getTenantSettings(tenantId: string): Promise<TenantSettingsRecord | null>;
  updateTenantSettings(input: {
    tenantId: string;
    name?: string;
    timezone?: string;
    locale?: string;
    defaultCurrency?: string;
    expectedVersion: number;
    now: Date;
  }): Promise<TenantSettingsRecord | "conflict" | null>;
}
