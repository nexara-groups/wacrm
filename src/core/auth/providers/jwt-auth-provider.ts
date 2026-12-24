import * as bcrypt from "bcryptjs";
import { SignJWT, jwtVerify, type JWTPayload } from "jose";
import { AppError } from "../../../shared/errors";
import { isRole } from "../../rbac";
import type { PermissionService } from "../../rbac/permission-service";
import type { Permission } from "../../rbac/permissions";
import type { AuthProvider, AuthUser, Credentials, Session } from "../auth-provider.interface";
import type { AuthAccount, UserAuthRepository } from "../user-auth-repository.interface";

export interface JwtAuthConfig {
  readonly secret: string;
  readonly issuer: string;
  readonly audience: string;
  readonly passwordCost?: number;
  readonly memberSessionSeconds?: number;
  readonly privilegedSessionSeconds?: number;
}

interface JwtClaims extends JWTPayload {
  readonly tenantId: string;
  readonly email: string;
  readonly role: string;
  readonly sv: number;
}

const DUMMY_PASSWORD_HASH = "$2b$12$kUx7PdyTpDofXV4NpJaAKePXb2PHSHaoNcZBTb8.whxoY2qqZnz62";
const MEMBER_SESSION_SECONDS = 60 * 60 * 24 * 7;
const PRIVILEGED_SESSION_SECONDS = 60 * 60 * 24;

export const SESSION_COOKIE = "nexara_session";

function normalizedEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Multi-tenant JWT credentials provider for D1. */
export class JwtAuthProvider implements AuthProvider {
  readonly name = "jwt";
  private readonly secretKey: Uint8Array;

  constructor(
    private readonly config: JwtAuthConfig,
    private readonly accounts: UserAuthRepository,
    private readonly permissions: PermissionService,
  ) {
    this.secretKey = new TextEncoder().encode(config.secret);
    if (this.secretKey.byteLength < 32) {
      throw AppError.validation("JWT secret must contain at least 32 bytes");
    }
  }

  async hashPassword(password: string): Promise<string> {
    return bcrypt.hash(password, this.config.passwordCost ?? 12);
  }

  async login(credentials: Credentials): Promise<Session> {
    const record = await this.accounts.findByEmail(normalizedEmail(credentials.email));
    if (!record) {
      await bcrypt.compare(credentials.password, DUMMY_PASSWORD_HASH);
      throw AppError.unauthenticated("Invalid email or password");
    }
    if (!(await bcrypt.compare(credentials.password, record.passwordHash))) {
      throw AppError.unauthenticated("Invalid email or password");
    }
    return this.issueSession(record);
  }

  async logout(accessToken: string): Promise<void> {
    const verified = await this.verifyToken(accessToken);
    if (verified?.payload.sub && verified.payload.tenantId) {
      await this.accounts.revokeSessions(verified.payload.sub, verified.payload.tenantId);
    }
  }

  async getCurrentUser(accessToken: string): Promise<AuthUser | null> {
    try {
      const verified = await this.verifyToken(accessToken);
      if (!verified?.payload.sub || !verified.payload.tenantId) return null;
      const record = await this.accounts.findByUserId(verified.payload.sub, verified.payload.tenantId);
      if (!record || record.sessionVersion !== verified.payload.sv) return null;
      return this.toAuthUser(record);
    } catch {
      return null;
    }
  }

  async getSession(accessToken: string): Promise<Session | null> {
    const user = await this.getCurrentUser(accessToken);
    return user ? { user, accessToken } : null;
  }

  verifyPermission(user: AuthUser, permission: Permission): boolean {
    return this.permissions.can(user.role, permission);
  }

  async issueSession(record: AuthAccount): Promise<Session> {
    const lifetime =
      record.role === "member"
        ? this.config.memberSessionSeconds ?? MEMBER_SESSION_SECONDS
        : this.config.privilegedSessionSeconds ?? PRIVILEGED_SESSION_SECONDS;
    const expiresAt = Math.floor(Date.now() / 1000) + lifetime;
    const accessToken = await new SignJWT({
      tenantId: record.tenantId,
      email: record.email,
      role: record.role,
      sv: record.sessionVersion,
    })
      .setProtectedHeader({ alg: "HS256" })
      .setSubject(record.userId)
      .setIssuer(this.config.issuer)
      .setAudience(this.config.audience)
      .setIssuedAt()
      .setExpirationTime(expiresAt)
      .sign(this.secretKey);
    return { user: this.toAuthUser(record), accessToken, expiresAt: expiresAt * 1000 };
  }

  private verifyToken(accessToken: string) {
    return jwtVerify<JwtClaims>(accessToken, this.secretKey, {
      algorithms: ["HS256"],
      issuer: this.config.issuer,
      audience: this.config.audience,
    }).catch(() => null);
  }

  private toAuthUser(record: AuthAccount): AuthUser {
    return {
      userId: record.userId,
      tenantId: record.tenantId,
      email: record.email,
      role: isRole(record.role) ? record.role : "member",
      displayName: record.displayName ?? undefined,
    };
  }
}
