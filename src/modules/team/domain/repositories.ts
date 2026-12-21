import type { TenantContext } from "../../../core/context";
import type { Role } from "../../../core/rbac";
import type { TeamMember } from "./types";

export interface TeamRepository {
  listMembers(tenant: TenantContext): Promise<TeamMember[]>;
  countOwners(tenant: TenantContext): Promise<number>;
  updateRole(tenant: TenantContext, userId: string, role: Role): Promise<void>;
  removeMember(tenant: TenantContext, userId: string): Promise<void>;
}
