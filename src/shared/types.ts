/** Opaque identifier types for readability. */
export type UserId = string;
export type TenantId = string;

/** Minimal authenticated principal shared across auth + rbac layers. */
export interface Principal {
  readonly userId: UserId;
  readonly tenantId: TenantId;
  readonly email: string;
}
