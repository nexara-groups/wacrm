import type { Principal } from "../../shared/types";
import type { Permission } from "../rbac/permissions";
import type { Role } from "../rbac/roles";

export interface AuthUser extends Principal {
  readonly role: Role;
  readonly displayName?: string;
}

export interface Session {
  readonly user: AuthUser;
  readonly accessToken: string;
  readonly expiresAt?: number;
}

export interface Credentials {
  readonly email: string;
  readonly password: string;
}

export interface AuthProvider {
  readonly name: string;
  login(credentials: Credentials): Promise<Session>;
  logout(accessToken: string): Promise<void>;
  getCurrentUser(accessToken: string): Promise<AuthUser | null>;
  getSession(accessToken: string): Promise<Session | null>;
  verifyPermission(user: AuthUser, permission: Permission): boolean;
}
