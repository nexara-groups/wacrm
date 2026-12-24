import type { Role } from "../rbac";
import type { TenantId, UserId } from "../../shared/types";

export interface AuthAccount {
  readonly userId: UserId;
  readonly tenantId: TenantId;
  readonly email: string;
  readonly passwordHash: string;
  readonly role: Role;
  readonly sessionVersion: number;
  readonly verifiedAt: string | null;
  readonly displayName: string | null;
}

export interface UserAuthRepository {
  countUsers(): Promise<number>;
  findByEmail(email: string): Promise<AuthAccount | null>;
  findByUserId(userId: UserId, tenantId: TenantId): Promise<AuthAccount | null>;
  createOwnerAccount(input: {
    tenantId: TenantId;
    tenantName: string;
    userId: UserId;
    email: string;
    passwordHash: string;
    displayName: string;
    grantPlatformAdmin?: boolean;
  }): Promise<AuthAccount>;
  createMemberAccount(input: {
    tenantId: TenantId;
    userId: UserId;
    email: string;
    passwordHash: string;
    displayName: string;
    role: Role;
  }): Promise<AuthAccount>;
  revokeSessions(userId: UserId, tenantId: TenantId): Promise<void>;
}
