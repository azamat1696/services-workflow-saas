import { IdentityError, AUTH_FAILED, registrationRejected } from "./errors";
import { hashPassword, verifyPassword } from "./password";
import { assertCanAssignRole, assertOwnerChange, type MembershipRole } from "./policy";
import type { IdentityStore, MembershipRecord, SessionRecord, TenantSettingsRecord, UserRecord } from "./store";
import { isValidSlug, newId, newSecret, normalizeEmail, normalizeSlug, sha256 } from "./tokens";

const ABSOLUTE_MS = 7 * 24 * 60 * 60 * 1000;
const IDLE_MS = 24 * 60 * 60 * 1000;
const VERIFY_MS = 24 * 60 * 60 * 1000;
const RESET_MS = 30 * 60 * 1000;
const INVITE_MS = 7 * 24 * 60 * 60 * 1000;

export interface AuthContext {
  session: SessionRecord;
  user: UserRecord;
  memberships: MembershipRecord[];
}

export class IdentityService {
  constructor(
    private readonly store: IdentityStore,
    private readonly appEnv: string,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async register(input: {
    email: string;
    password: string;
    displayName: string;
    tenantName: string;
    tenantSlug: string;
    timezone: string;
    locale: string;
    defaultCurrency: string;
  }): Promise<{ verificationToken: string }> {
    this.assertPassword(input.password);
    const email = normalizeEmail(input.email);
    const slug = normalizeSlug(input.tenantSlug);
    if (!isValidSlug(slug)) {
      throw new IdentityError("VALIDATION", 400, "Tenant slug is invalid.");
    }
    if (await this.store.findUserByEmail(email)) {
      throw registrationRejected();
    }
    if (await this.store.findTenantBySlug(slug)) {
      throw new IdentityError("SLUG_TAKEN", 409, "Tenant slug is already in use.");
    }
    const verificationToken = newSecret();
    const now = this.now();
    try {
      await this.store.createOwnerOnboarding({
        tenantId: newId(),
        userId: newId(),
        membershipId: newId(),
        verificationId: newId(),
        slug,
        tenantName: input.tenantName.trim(),
        timezone: input.timezone,
        locale: input.locale,
        defaultCurrency: input.defaultCurrency.toUpperCase(),
        emailNormalized: email,
        passwordHash: await hashPassword(input.password, this.appEnv),
        displayName: input.displayName.trim(),
        verificationTokenHash: sha256(verificationToken),
        verificationExpiresAt: new Date(now.getTime() + VERIFY_MS),
        now,
      });
    } catch (error) {
      if (isUniqueConflict(error)) {
        throw registrationRejected();
      }
      throw error;
    }
    return { verificationToken };
  }

  async verifyEmail(token: string): Promise<void> {
    const ok = await this.store.consumeEmailVerification(sha256(token), this.now());
    if (!ok) {
      throw new IdentityError("TOKEN_INVALID", 400, "Verification token is invalid or expired.");
    }
  }

  async login(input: { email: string; password: string }): Promise<{
    sessionToken: string;
    csrfToken: string;
    activeTenantId: string | null;
  }> {
    const user = await this.store.findUserByEmail(normalizeEmail(input.email));
    if (!user || user.status !== "ACTIVE" || user.emailVerifiedAt === null) {
      throw AUTH_FAILED;
    }
    if (!(await verifyPassword(user.passwordHash, input.password))) {
      throw AUTH_FAILED;
    }
    const memberships = await this.store.listMemberships(user.id);
    const active = memberships.find((membership) => membership.status === "ACTIVE") ?? null;
    return this.issueSession(user.id, active?.tenantId ?? null);
  }

  async logout(sessionToken: string): Promise<void> {
    const session = await this.store.findSession(sha256(sessionToken));
    if (session && session.revokedAt === null) {
      await this.store.revokeSession(session.id, this.now());
    }
  }

  async forgotPassword(email: string): Promise<{ resetToken: string | null }> {
    const user = await this.store.findUserByEmail(normalizeEmail(email));
    if (!user || user.status !== "ACTIVE") {
      return { resetToken: null };
    }
    const resetToken = newSecret();
    const now = this.now();
    await this.store.createPasswordReset({
      id: newId(),
      userId: user.id,
      tokenHash: sha256(resetToken),
      expiresAt: new Date(now.getTime() + RESET_MS),
      now,
    });
    return { resetToken };
  }

  async resetPassword(input: { token: string; password: string }): Promise<void> {
    this.assertPassword(input.password);
    const userId = await this.store.consumePasswordReset({
      tokenHash: sha256(input.token),
      passwordHash: await hashPassword(input.password, this.appEnv),
      now: this.now(),
    });
    if (!userId) {
      throw new IdentityError("TOKEN_INVALID", 400, "Reset token is invalid or expired.");
    }
    await this.store.revokeUserSessions(userId, this.now());
  }

  async authenticate(sessionToken: string | undefined): Promise<AuthContext | null> {
    if (!sessionToken) {
      return null;
    }
    const session = await this.store.findSession(sha256(sessionToken));
    const now = this.now();
    if (!session || session.revokedAt || session.expiresAt <= now || session.idleExpiresAt <= now) {
      return null;
    }
    const user = await this.findUserBySession(session);
    if (!user || user.status !== "ACTIVE") {
      return null;
    }
    const nextIdle = new Date(now.getTime() + IDLE_MS);
    if (nextIdle < session.expiresAt) {
      await this.store.touchSession(session.id, nextIdle);
    }
    const memberships = await this.store.listMemberships(user.id);
    return { session: { ...session, idleExpiresAt: nextIdle }, user, memberships };
  }

  async issueCsrf(sessionToken: string | undefined): Promise<string> {
    const csrfToken = newSecret();
    if (sessionToken) {
      const session = await this.store.findSession(sha256(sessionToken));
      if (session && session.revokedAt === null) {
        await this.store.replaceSessionCsrf(session.id, sha256(csrfToken));
      }
    }
    return csrfToken;
  }

  assertCsrf(session: SessionRecord | null, headerToken: string | undefined, cookieToken: string | undefined): void {
    if (!headerToken || !cookieToken || headerToken !== cookieToken) {
      throw new IdentityError("CSRF_INVALID", 403, "CSRF token is missing or invalid.");
    }
    if (session && session.csrfTokenHash !== sha256(headerToken)) {
      throw new IdentityError("CSRF_INVALID", 403, "CSRF token is missing or invalid.");
    }
  }

  async switchTenant(auth: AuthContext, tenantId: string): Promise<{
    sessionToken: string;
    csrfToken: string;
    activeTenantId: string;
  }> {
    const membership = auth.memberships.find(
      (item) => item.tenantId === tenantId && item.status === "ACTIVE",
    );
    if (!membership) {
      throw new IdentityError("FORBIDDEN", 403, "No active membership in that tenant.");
    }
    await this.store.revokeSession(auth.session.id, this.now());
    const issued = await this.issueSession(auth.user.id, tenantId);
    return { ...issued, activeTenantId: tenantId };
  }

  requireTenant(auth: AuthContext): MembershipRecord {
    const membership = auth.memberships.find(
      (item) => item.tenantId === auth.session.activeTenantId && item.status === "ACTIVE",
    );
    if (!membership || auth.session.activeTenantId === null) {
      throw new IdentityError("TENANT_CONTEXT_REQUIRED", 403, "An active tenant is required.");
    }
    return membership;
  }

  async listMembers(auth: AuthContext): Promise<MembershipRecord[]> {
    const current = this.requireTenant(auth);
    return this.store.listTenantMembers(current.tenantId);
  }

  async getMember(auth: AuthContext, membershipId: string): Promise<MembershipRecord> {
    const current = this.requireTenant(auth);
    const membership = await this.store.findMembership(current.tenantId, membershipId);
    if (!membership) {
      throw new IdentityError("NOT_FOUND", 404, "Membership was not found.");
    }
    return membership;
  }

  async changeMember(
    auth: AuthContext,
    membershipId: string,
    input: { role?: MembershipRole; status?: "ACTIVE" | "DISABLED" },
  ): Promise<void> {
    const actor = this.requireTenant(auth);
    const current = await this.store.findMembership(actor.tenantId, membershipId);
    if (!current) {
      throw new IdentityError("NOT_FOUND", 404, "Membership was not found.");
    }
    assertCanAssignRole(actor.role, input.role ?? current.role);
    const nextRole = input.role ?? current.role;
    const nextStatus = input.status ?? current.status;
    if (nextRole === "OWNER" && actor.role !== "OWNER") {
      throw new IdentityError("FORBIDDEN", 403, "Only an owner can assign another owner.");
    }
    const owners = await this.store.countActiveOwners(actor.tenantId);
    assertOwnerChange({
      activeOwnerCount: owners,
      currentRole: current.role,
      nextRole,
      nextStatus,
    });
    try {
      await this.store.updateMembership({
        tenantId: actor.tenantId,
        membershipId,
        role: nextRole,
        status: nextStatus,
        now: this.now(),
      });
    } catch (error) {
      if (errorCode(error) === "LAST_OWNER") {
        throw new IdentityError("LAST_OWNER", 409, "The last owner cannot be removed or demoted.");
      }
      if (errorCode(error) === "NOT_FOUND") {
        throw new IdentityError("NOT_FOUND", 404, "Membership was not found.");
      }
      throw error;
    }
  }

  async invite(auth: AuthContext, input: { email: string; role: MembershipRole }): Promise<{ inviteToken: string }> {
    const actor = this.requireTenant(auth);
    if (actor.role !== "OWNER") {
      throw new IdentityError("FORBIDDEN", 403, "Only an owner can invite members.");
    }
    if (input.role === "OWNER" && actor.role !== "OWNER") {
      throw new IdentityError("FORBIDDEN", 403, "Only an owner can assign another owner.");
    }
    const inviteToken = newSecret();
    const now = this.now();
    await this.store.createInvite({
      id: newId(),
      tenantId: actor.tenantId,
      emailNormalized: normalizeEmail(input.email),
      role: input.role,
      tokenHash: sha256(inviteToken),
      expiresAt: new Date(now.getTime() + INVITE_MS),
      invitedByMembershipId: actor.id,
      now,
    });
    return { inviteToken };
  }

  async acceptInvite(input: { token: string; password: string; displayName: string }): Promise<void> {
    this.assertPassword(input.password);
    const now = this.now();
    const invite = await this.store.findInviteByHash(sha256(input.token));
    if (!invite || invite.acceptedAt || invite.expiresAt <= now) {
      throw new IdentityError("TOKEN_INVALID", 400, "Invite token is invalid or expired.");
    }
    const existing = await this.store.findUserByEmail(invite.emailNormalized);
    try {
      if (existing) {
        if (!(await verifyPassword(existing.passwordHash, input.password))) {
          throw new IdentityError("AUTH_FAILED", 401, "Email or password is incorrect.");
        }
        await this.store.completeInvite({
          inviteId: invite.id,
          tenantId: invite.tenantId,
          role: invite.role,
          now,
          existingUserId: existing.id,
          newUser: null,
          membershipId: newId(),
        });
        return;
      }
      await this.store.completeInvite({
        inviteId: invite.id,
        tenantId: invite.tenantId,
        role: invite.role,
        now,
        existingUserId: null,
        newUser: {
          id: newId(),
          emailNormalized: invite.emailNormalized,
          passwordHash: await hashPassword(input.password, this.appEnv),
          displayName: input.displayName.trim(),
        },
        membershipId: newId(),
      });
    } catch (error) {
      if (errorCode(error) === "TOKEN_INVALID" || errorCode(error) === "P2002") {
        throw new IdentityError("TOKEN_INVALID", 400, "Invite token is invalid or expired.");
      }
      throw error;
    }
  }

  async settings(auth: AuthContext): Promise<TenantSettingsRecord> {
    const current = this.requireTenant(auth);
    const settings = await this.store.getTenantSettings(current.tenantId);
    if (!settings || settings.status !== "ACTIVE") {
      throw new IdentityError("NOT_FOUND", 404, "Tenant was not found.");
    }
    return settings;
  }

  async updateSettings(
    auth: AuthContext,
    input: {
      name?: string;
      timezone?: string;
      locale?: string;
      defaultCurrency?: string;
      expectedVersion: number;
    },
  ): Promise<TenantSettingsRecord> {
    const actor = this.requireTenant(auth);
    if (actor.role !== "OWNER") {
      throw new IdentityError("FORBIDDEN", 403, "Only an owner can change tenant settings.");
    }
    const updated = await this.store.updateTenantSettings({
      tenantId: actor.tenantId,
      name: input.name?.trim(),
      timezone: input.timezone,
      locale: input.locale,
      defaultCurrency: input.defaultCurrency?.toUpperCase(),
      expectedVersion: input.expectedVersion,
      now: this.now(),
    });
    if (updated === "conflict") {
      throw new IdentityError("VERSION_CONFLICT", 409, "Tenant settings were updated by someone else.");
    }
    if (!updated) {
      throw new IdentityError("NOT_FOUND", 404, "Tenant was not found.");
    }
    return updated;
  }

  private async issueSession(userId: string, activeTenantId: string | null): Promise<{
    sessionToken: string;
    csrfToken: string;
    activeTenantId: string | null;
  }> {
    const sessionToken = newSecret();
    const csrfToken = newSecret();
    const now = this.now();
    await this.store.createSession({
      id: newId(),
      userId,
      tokenHash: sha256(sessionToken),
      csrfTokenHash: sha256(csrfToken),
      activeTenantId,
      expiresAt: new Date(now.getTime() + ABSOLUTE_MS),
      idleExpiresAt: new Date(now.getTime() + IDLE_MS),
      now,
    });
    return { sessionToken, csrfToken, activeTenantId };
  }

  private async findUserBySession(session: SessionRecord): Promise<UserRecord | null> {
    return this.store.findUserById(session.userId);
  }

  private assertPassword(password: string): void {
    if (password.length < 12 || password.length > 128) {
      throw new IdentityError("VALIDATION", 400, "Password must be 12 to 128 characters.");
    }
  }
}

function isUniqueConflict(error: unknown): boolean {
  return errorCode(error) === "P2002";
}

function errorCode(error: unknown): string | null {
  if (typeof error === "object" && error !== null && "code" in error && typeof error.code === "string") {
    return error.code;
  }
  return null;
}
