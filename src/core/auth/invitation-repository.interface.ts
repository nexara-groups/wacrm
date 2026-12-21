import type { TenantContext } from "../context";
import type { Role } from "../rbac";

export interface InvitationRecord {
  readonly id: string;
  readonly tenantId: string;
  readonly email: string;
  readonly role: Role;
  readonly tokenHash: string;
  readonly expiresAt: string;
  readonly acceptedAt: string | null;
}

export interface InvitationRepository {
  findByTokenHash(tokenHash: string): Promise<InvitationRecord | null>;
  markAccepted(tenant: TenantContext, invitationId: string): Promise<void>;
}
