import { AppError } from "../../shared/errors";
import type { TenantId } from "../../shared/types";

export interface TenantContext {
  readonly tenantId: TenantId;
}

export function createTenantContext(tenantId: TenantId): TenantContext {
  if (!tenantId || tenantId.trim().length === 0) {
    throw AppError.validation("tenantId is required to build a TenantContext");
  }
  return { tenantId };
}
