import type { TenantContext } from "../../../core/context";
import type { DatabaseProvider, Row } from "../../../core/database";
import { isRole, type Role } from "../../../core/rbac";
import type { TeamRepository } from "../domain/repositories";
import type { TeamMember } from "../domain/types";

interface MemberRow extends Row {
  user_id: string;
  email: string;
  display_name: string | null;
  role: string;
  created_at: string;
}

export class SqlTeamRepository implements TeamRepository {
  constructor(private readonly db: DatabaseProvider) {}

  async listMembers(tenant: TenantContext): Promise<TeamMember[]> {
    const { rows } = await this.db.query<MemberRow>(
      `select p.user_id, u.email, p.display_name, p.role, p.created_at
       from profiles p
       join users u on u.id = p.user_id
       where p.tenant_id = $1
       order by p.created_at asc`,
      [tenant.tenantId],
    );
    return rows.map((row) => ({
      userId: row.user_id,
      email: row.email,
      displayName: row.display_name,
      role: isRole(row.role) ? row.role : "member",
      createdAt: row.created_at,
    }));
  }

  async countOwners(tenant: TenantContext): Promise<number> {
    const { rows } = await this.db.query<{ count: number }>(
      `select count(*) as count from profiles where tenant_id = $1 and role = 'owner'`,
      [tenant.tenantId],
    );
    return Number(rows[0]?.count ?? 0);
  }

  async updateRole(tenant: TenantContext, userId: string, role: Role): Promise<void> {
    await this.db.query(
      `update profiles
       set role = $3, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       where tenant_id = $1 and user_id = $2`,
      [tenant.tenantId, userId, role],
    );
  }

  async removeMember(tenant: TenantContext, userId: string): Promise<void> {
    await this.db.query(`delete from profiles where tenant_id = $1 and user_id = $2`, [tenant.tenantId, userId]);
  }
}
