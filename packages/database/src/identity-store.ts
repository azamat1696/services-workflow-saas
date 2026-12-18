import type { IdentityStore, MembershipRecord, UserRecord } from "@serviceflow/application";
import type { MembershipRole, MembershipStatus, PrismaClient } from "@prisma/client";

function userOf(row: {
  id: string;
  emailNormalized: string;
  passwordHash: string;
  status: "ACTIVE" | "DISABLED";
  displayName: string;
  emailVerifiedAt: Date | null;
}): UserRecord {
  return row;
}

function membershipOf(row: {
  id: string;
  tenantId: string;
  userId: string;
  role: MembershipRole;
  status: MembershipStatus;
  tenant: { name: string; slug: string };
}): MembershipRecord {
  return {
    id: row.id,
    tenantId: row.tenantId,
    userId: row.userId,
    role: row.role,
    status: row.status,
    tenantName: row.tenant.name,
    tenantSlug: row.tenant.slug,
  };
}

const membershipInclude = { tenant: { select: { name: true, slug: true } } } as const;

export function createIdentityStore(prisma: PrismaClient): IdentityStore {
  return {
    async findUserByEmail(emailNormalized) {
      const row = await prisma.user.findUnique({ where: { emailNormalized } });
      return row ? userOf(row) : null;
    },
    async findUserById(userId) {
      const row = await prisma.user.findUnique({ where: { id: userId } });
      return row ? userOf(row) : null;
    },
    async findTenantBySlug(slug) {
      return prisma.tenant.findUnique({ where: { slug }, select: { id: true } });
    },
    async createOwnerOnboarding(input) {
      await prisma.$transaction(async (tx) => {
        await tx.tenant.create({
          data: {
            id: input.tenantId,
            slug: input.slug,
            name: input.tenantName,
            status: "ACTIVE",
            timezone: input.timezone,
            locale: input.locale,
            defaultCurrency: input.defaultCurrency,
            settings: {},
            createdAt: input.now,
            updatedAt: input.now,
          },
        });
        await tx.user.create({
          data: {
            id: input.userId,
            emailNormalized: input.emailNormalized,
            passwordHash: input.passwordHash,
            status: "ACTIVE",
            displayName: input.displayName,
            createdAt: input.now,
            updatedAt: input.now,
          },
        });
        await tx.membership.create({
          data: {
            id: input.membershipId,
            tenantId: input.tenantId,
            userId: input.userId,
            role: "OWNER",
            status: "ACTIVE",
            joinedAt: input.now,
            createdAt: input.now,
            updatedAt: input.now,
          },
        });
        await tx.emailVerificationToken.create({
          data: {
            id: input.verificationId,
            userId: input.userId,
            tokenHash: input.verificationTokenHash,
            expiresAt: input.verificationExpiresAt,
            createdAt: input.now,
          },
        });
      });
    },
    async consumeEmailVerification(tokenHash, now) {
      const token = await prisma.emailVerificationToken.findUnique({ where: { tokenHash } });
      if (!token || token.usedAt || token.expiresAt <= now) {
        return false;
      }
      await prisma.$transaction([
        prisma.emailVerificationToken.update({ where: { id: token.id }, data: { usedAt: now } }),
        prisma.user.update({ where: { id: token.userId }, data: { emailVerifiedAt: now } }),
      ]);
      return true;
    },
    async createSession(input) {
      await prisma.session.create({
        data: {
          id: input.id,
          userId: input.userId,
          tokenHash: input.tokenHash,
          csrfTokenHash: input.csrfTokenHash,
          activeTenantId: input.activeTenantId,
          expiresAt: input.expiresAt,
          idleExpiresAt: input.idleExpiresAt,
          createdAt: input.now,
        },
      });
    },
    async findSession(tokenHash) {
      const row = await prisma.session.findUnique({ where: { tokenHash } });
      if (!row) {
        return null;
      }
      return {
        id: row.id,
        userId: row.userId,
        csrfTokenHash: row.csrfTokenHash,
        activeTenantId: row.activeTenantId,
        expiresAt: row.expiresAt,
        idleExpiresAt: row.idleExpiresAt,
        revokedAt: row.revokedAt,
      };
    },
    async touchSession(id, idleExpiresAt) {
      await prisma.session.update({ where: { id }, data: { idleExpiresAt } });
    },
    async revokeSession(id, now) {
      await prisma.session.update({ where: { id }, data: { revokedAt: now } });
    },
    async revokeUserSessions(userId, now) {
      await prisma.session.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: now },
      });
    },
    async replaceSessionCsrf(id, csrfTokenHash) {
      await prisma.session.update({ where: { id }, data: { csrfTokenHash } });
    },
    async listMemberships(userId) {
      const rows = await prisma.membership.findMany({ where: { userId }, include: membershipInclude });
      return rows.map(membershipOf);
    },
    async listTenantMembers(tenantId) {
      const rows = await prisma.membership.findMany({ where: { tenantId }, include: membershipInclude });
      return rows.map(membershipOf);
    },
    async findMembership(tenantId, membershipId) {
      const row = await prisma.membership.findFirst({
        where: { tenantId, id: membershipId },
        include: membershipInclude,
      });
      return row ? membershipOf(row) : null;
    },
    async findActiveMembership(tenantId, userId) {
      const row = await prisma.membership.findFirst({
        where: { tenantId, userId, status: "ACTIVE" },
        include: membershipInclude,
      });
      return row ? membershipOf(row) : null;
    },
    async countActiveOwners(tenantId) {
      return prisma.membership.count({
        where: { tenantId, role: "OWNER", status: "ACTIVE" },
      });
    },
    async updateMembership(input) {
      await prisma.$transaction(async (tx) => {
        const owners = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT id FROM memberships
          WHERE tenantId = ${input.tenantId} AND role = 'OWNER' AND status = 'ACTIVE'
          FOR UPDATE
        `;
        const current = await tx.membership.findFirst({
          where: { id: input.membershipId, tenantId: input.tenantId },
        });
        if (!current) {
          throw coded("NOT_FOUND");
        }
        const removesOwner =
          current.role === "OWNER" && (input.role !== "OWNER" || input.status !== "ACTIVE");
        if (removesOwner && owners.length <= 1) {
          throw coded("LAST_OWNER");
        }
        await tx.membership.update({
          where: { id: current.id },
          data: { role: input.role, status: input.status, updatedAt: input.now },
        });
      });
    },
    async createInvite(input) {
      await prisma.invite.create({
        data: {
          id: input.id,
          tenantId: input.tenantId,
          emailNormalized: input.emailNormalized,
          role: input.role,
          tokenHash: input.tokenHash,
          expiresAt: input.expiresAt,
          invitedByMembershipId: input.invitedByMembershipId,
          createdAt: input.now,
        },
      });
    },
    async findInviteByHash(tokenHash) {
      const row = await prisma.invite.findUnique({ where: { tokenHash } });
      if (!row) {
        return null;
      }
      return {
        id: row.id,
        tenantId: row.tenantId,
        emailNormalized: row.emailNormalized,
        role: row.role,
        expiresAt: row.expiresAt,
        acceptedAt: row.acceptedAt,
      };
    },
    async completeInvite(input) {
      await prisma.$transaction(async (tx) => {
        const invite = await tx.invite.findUnique({ where: { id: input.inviteId } });
        if (!invite || invite.acceptedAt || invite.expiresAt <= input.now) {
          throw coded("TOKEN_INVALID");
        }
        let userId = input.existingUserId;
        if (!userId) {
          if (!input.newUser) {
            throw coded("TOKEN_INVALID");
          }
          await tx.user.create({
            data: {
              id: input.newUser.id,
              emailNormalized: input.newUser.emailNormalized,
              passwordHash: input.newUser.passwordHash,
              status: "ACTIVE",
              displayName: input.newUser.displayName,
              emailVerifiedAt: input.now,
              createdAt: input.now,
              updatedAt: input.now,
            },
          });
          userId = input.newUser.id;
        }
        await tx.membership.create({
          data: {
            id: input.membershipId,
            tenantId: input.tenantId,
            userId,
            role: input.role,
            status: "ACTIVE",
            joinedAt: input.now,
            createdAt: input.now,
            updatedAt: input.now,
          },
        });
        await tx.invite.update({ where: { id: invite.id }, data: { acceptedAt: input.now } });
      });
    },
    async createPasswordReset(input) {
      await prisma.passwordResetToken.create({
        data: {
          id: input.id,
          userId: input.userId,
          tokenHash: input.tokenHash,
          expiresAt: input.expiresAt,
          createdAt: input.now,
        },
      });
    },
    async consumePasswordReset(input) {
      const token = await prisma.passwordResetToken.findUnique({ where: { tokenHash: input.tokenHash } });
      if (!token || token.usedAt || token.expiresAt <= input.now) {
        return null;
      }
      await prisma.$transaction([
        prisma.passwordResetToken.update({ where: { id: token.id }, data: { usedAt: input.now } }),
        prisma.user.update({
          where: { id: token.userId },
          data: { passwordHash: input.passwordHash, emailVerifiedAt: input.now },
        }),
      ]);
      return token.userId;
    },
    async getTenantSettings(tenantId) {
      const row = await prisma.tenant.findUnique({ where: { id: tenantId } });
      if (!row) {
        return null;
      }
      return {
        id: row.id,
        name: row.name,
        slug: row.slug,
        timezone: row.timezone,
        locale: row.locale,
        defaultCurrency: row.defaultCurrency,
        version: row.version,
        status: row.status,
      };
    },
    async updateTenantSettings(input) {
      const result = await prisma.tenant.updateMany({
        where: { id: input.tenantId, version: input.expectedVersion, status: "ACTIVE" },
        data: {
          name: input.name,
          timezone: input.timezone,
          locale: input.locale,
          defaultCurrency: input.defaultCurrency,
          version: { increment: 1 },
          updatedAt: input.now,
        },
      });
      if (result.count === 1) {
        const row = await prisma.tenant.findUnique({ where: { id: input.tenantId } });
        if (!row) {
          return null;
        }
        return {
          id: row.id,
          name: row.name,
          slug: row.slug,
          timezone: row.timezone,
          locale: row.locale,
          defaultCurrency: row.defaultCurrency,
          version: row.version,
          status: row.status,
        };
      }
      const exists = await prisma.tenant.findUnique({ where: { id: input.tenantId }, select: { id: true } });
      return exists ? "conflict" : null;
    },
  };
}

function coded(code: string): Error & { code: string } {
  const error = new Error(code) as Error & { code: string };
  error.code = code;
  return error;
}

export function isPrismaUnique(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && (error as { code: string }).code === "P2002";
}
