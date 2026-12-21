import type { InvitationRecord, InvitationRepository } from "../../core/auth/invitation-repository.interface";
import type { TenantContext } from "../../core/context";
import type { DatabaseProvider, Row } from "../../core/database";
import { isRole } from "../../core/rbac";

interface InvitationRow extends Row {
  id: string;
  tenant_id: string;
  email: string;
  role: string;
  token_hash: string;
  expires_at: string;
  accepted_at: string | null;
  created_at?: string;
}

export class SqlInvitationRepository implements InvitationRepository {
  constructor(private readonly db: DatabaseProvider) {}

  async findByTokenHash(tokenHash: string): Promise<InvitationRecord | null> {
    const { rows } = await this.db.query<InvitationRow>(
      `select id, tenant_id, email, role, token_hash, expires_at, accepted_at
       from tenant_invitations
       where token_hash = $1
       limit 1 /* no-tenant */`,
      [tokenHash],
    );
    const row = rows[0];
    if (!row) return null;
    return {
      id: row.id,
      tenantId: row.tenant_id,
      email: row.email,
      role: isRole(row.role) ? row.role : "member",
      tokenHash: row.token_hash,
      expiresAt: row.expires_at,
      acceptedAt: row.accepted_at,
      createdAt: row.created_at,
    };
  }

  async listPending(tenant: TenantContext): Promise<InvitationRecord[]> {
    const { rows } = await this.db.query<InvitationRow>(
      `select id, tenant_id, email, role, token_hash, expires_at, accepted_at, created_at
       from tenant_invitations
       where tenant_id = $1 and accepted_at is null and expires_at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       order by created_at desc`,
      [tenant.tenantId],
    );
    return rows.map((row) => ({
      id: row.id,
      tenantId: row.tenant_id,
      email: row.email,
      role: isRole(row.role) ? row.role : "member",
      tokenHash: row.token_hash,
      expiresAt: row.expires_at,
      acceptedAt: row.accepted_at,
      createdAt: row.created_at,
    }));
  }

  async create(
    tenant: TenantContext,
    invitation: InvitationRecord & { invitedBy?: string | null },
  ): Promise<void> {
    await this.db.query(
      `insert into tenant_invitations (id, tenant_id, email, role, token_hash, invited_by, expires_at)
       values ($1, $2, $3, $4, $5, $6, $7)`,
      [
        invitation.id,
        tenant.tenantId,
        invitation.email,
        invitation.role,
        invitation.tokenHash,
        invitation.invitedBy ?? null,
        invitation.expiresAt,
      ],
    );
  }

  async revoke(tenant: TenantContext, invitationId: string): Promise<void> {
    await this.db.query(
      `delete from tenant_invitations where tenant_id = $1 and id = $2 and accepted_at is null`,
      [tenant.tenantId, invitationId],
    );
  }

  async markAccepted(tenant: TenantContext, invitationId: string): Promise<void> {
    await this.db.query(
      `update tenant_invitations
       set accepted_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       where id = $1 and tenant_id = $2`,
      [invitationId, tenant.tenantId],
    );
  }
}
