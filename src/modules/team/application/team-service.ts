import { AppError } from "../../../shared/errors";
import { err, ok, type Result } from "../../../shared/result";
import { isAuthenticated, type RequestContext } from "../../../core/context";
import type { PermissionService } from "../../../core/rbac";
import type { UserAuthRepository } from "../../../core/auth/user-auth-repository.interface";
import type { InvitationRepository } from "../../../core/auth/invitation-repository.interface";
import type { JwtAuthProvider } from "../../../core/auth/providers/jwt-auth-provider";
import { sha256Hex } from "../../../shared/webhook-crypto";
import type { TeamRepository } from "../domain/repositories";
import { isAssignableRole, type TeamInvitation, type TeamMember } from "../domain/types";

export class TeamService {
  constructor(
    private readonly team: TeamRepository,
    private readonly users: UserAuthRepository,
    private readonly invitations: InvitationRepository,
    private readonly jwt: JwtAuthProvider,
    private readonly permissions: PermissionService,
  ) {}

  async list(ctx: RequestContext): Promise<Result<{ members: TeamMember[]; invitations: TeamInvitation[] }>> {
    try {
      const auth = this.require(ctx, "users:read");
      const members = await this.team.listMembers({ tenantId: auth.tenantId });
      const invitations = (await this.invitations.listPending({ tenantId: auth.tenantId })).map((item) => ({
        id: item.id,
        email: item.email,
        role: item.role,
        expiresAt: item.expiresAt,
        createdAt: item.createdAt ?? null,
      }));
      return ok({ members, invitations });
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async createMember(
    ctx: RequestContext,
    input: { name?: string; email?: string; role?: string; password?: string },
  ): Promise<Result<TeamMember>> {
    try {
      const auth = this.require(ctx, "users:manage");
      const email = input.email?.trim().toLowerCase() ?? "";
      const name = input.name?.trim() || email;
      if (!email || !input.password) throw AppError.validation("Name, email, role, and password are required.");
      if (input.password.length < 8) throw AppError.validation("Password must be at least 8 characters.");
      if (!isAssignableRole(input.role)) throw AppError.validation("Role must be admin, manager, or member.");
      if (await this.users.findByEmail(email)) {
        throw AppError.conflict("An account with this email already exists.");
      }
      const passwordHash = await this.jwt.hashPassword(input.password);
      const account = await this.users.createMemberAccount({
        tenantId: auth.tenantId,
        userId: crypto.randomUUID(),
        email,
        passwordHash,
        displayName: name,
        role: input.role,
      });
      return ok({
        userId: account.userId,
        email: account.email,
        displayName: account.displayName,
        role: account.role,
        createdAt: new Date().toISOString(),
      });
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async createInvitation(
    ctx: RequestContext,
    input: { email?: string; role?: string },
    origin: string,
  ): Promise<Result<{ invitation: TeamInvitation; joinUrl: string }>> {
    try {
      const auth = this.require(ctx, "users:manage");
      const email = input.email?.trim().toLowerCase() ?? "";
      if (!email) throw AppError.validation("Email is required.");
      if (!isAssignableRole(input.role)) throw AppError.validation("Role must be admin, manager, or member.");
      const token = `${crypto.randomUUID()}${crypto.randomUUID()}`.replace(/-/g, "");
      const invitation = {
        id: crypto.randomUUID(),
        tenantId: auth.tenantId,
        email,
        role: input.role,
        tokenHash: await sha256Hex(token),
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        acceptedAt: null,
        createdAt: new Date().toISOString(),
        invitedBy: auth.userId,
      };
      await this.invitations.create({ tenantId: auth.tenantId }, invitation);
      return ok({
        invitation: {
          id: invitation.id,
          email: invitation.email,
          role: invitation.role,
          expiresAt: invitation.expiresAt,
          createdAt: invitation.createdAt,
        },
        joinUrl: `${origin.replace(/\/$/, "")}/join/${token}`,
      });
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async updateRole(ctx: RequestContext, userId: string, role: string): Promise<Result<TeamMember>> {
    try {
      const auth = this.require(ctx, "users:manage");
      if (!isAssignableRole(role) && role !== "owner") {
        throw AppError.validation("Role must be owner, admin, manager, or member.");
      }
      const members = await this.team.listMembers({ tenantId: auth.tenantId });
      const target = members.find((member) => member.userId === userId);
      if (!target) throw AppError.notFound("Team member not found.");
      if (target.role === "owner" && role !== "owner") {
        if (auth.userId === userId) throw AppError.validation("You cannot demote yourself from owner.");
        if ((await this.team.countOwners({ tenantId: auth.tenantId })) <= 1) {
          throw AppError.validation("The last owner cannot be demoted.");
        }
      }
      if (role === "owner" && auth.role !== "owner") {
        throw AppError.forbidden("Only an owner can assign the owner role.");
      }
      await this.team.updateRole({ tenantId: auth.tenantId }, userId, role);
      await this.users.revokeSessions(userId, auth.tenantId);
      return ok({ ...target, role });
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async removeMember(ctx: RequestContext, userId: string): Promise<Result<{ removed: true }>> {
    try {
      const auth = this.require(ctx, "users:manage");
      if (auth.userId === userId) throw AppError.validation("You cannot remove yourself from the workspace.");
      const members = await this.team.listMembers({ tenantId: auth.tenantId });
      const target = members.find((member) => member.userId === userId);
      if (!target) throw AppError.notFound("Team member not found.");
      if (target.role === "owner" && (await this.team.countOwners({ tenantId: auth.tenantId })) <= 1) {
        throw AppError.validation("The last owner cannot be removed.");
      }
      await this.users.revokeSessions(userId, auth.tenantId);
      await this.team.removeMember({ tenantId: auth.tenantId }, userId);
      return ok({ removed: true });
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async revokeInvitation(ctx: RequestContext, invitationId: string): Promise<Result<{ revoked: true }>> {
    try {
      const auth = this.require(ctx, "users:manage");
      await this.invitations.revoke({ tenantId: auth.tenantId }, invitationId);
      return ok({ revoked: true });
    } catch (error) {
      return err(toAppError(error));
    }
  }

  private require(ctx: RequestContext, permission: Parameters<PermissionService["canInTenant"]>[1]) {
    if (!isAuthenticated(ctx)) throw AppError.unauthenticated();
    this.permissions.assertInTenant(ctx.user, permission, ctx.tenant.tenantId);
    return ctx.user;
  }
}

function toAppError(error: unknown): AppError {
  return error instanceof AppError ? error : AppError.database("Team operation failed", error);
}
