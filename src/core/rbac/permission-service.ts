import { AppError } from "../../shared/errors";
import type { Principal, TenantId } from "../../shared/types";
import type { Permission } from "./permissions";
import { ROLE_PERMISSIONS } from "./role-permissions";
import type { Role } from "./roles";

export class PermissionService {
  constructor(
    private readonly mapping: Record<Role, ReadonlySet<Permission>> = ROLE_PERMISSIONS,
  ) {}

  can(role: Role, permission: Permission): boolean {
    return this.mapping[role]?.has(permission) ?? false;
  }

  permissionsFor(role: Role): readonly Permission[] {
    return [...(this.mapping[role] ?? new Set<Permission>())];
  }

  canInTenant(
    principal: Principal & { role: Role },
    permission: Permission,
    resourceTenantId: TenantId,
  ): boolean {
    if (principal.tenantId !== resourceTenantId) return false;
    return this.can(principal.role, permission);
  }

  assertInTenant(
    principal: Principal & { role: Role },
    permission: Permission,
    resourceTenantId: TenantId,
  ): void {
    if (!this.canInTenant(principal, permission, resourceTenantId)) {
      throw AppError.forbidden(
        `Role "${principal.role}" lacks "${permission}" in tenant ${resourceTenantId}`,
      );
    }
  }
}
