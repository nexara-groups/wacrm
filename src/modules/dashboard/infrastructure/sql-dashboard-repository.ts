import type { TenantContext } from "../../../core/context";
import type { DatabaseProvider } from "../../../core/database";
import type { DashboardKpis, DashboardRepository } from "../domain/repositories";

export class SqlDashboardRepository implements DashboardRepository {
  constructor(private readonly db: DatabaseProvider) {}

  async kpis(tenant: TenantContext): Promise<DashboardKpis> {
    const open = await this.count(`select count(*) as count from conversations where tenant_id = $1 and status = 'open'`, tenant);
    const contacts = await this.count(`select count(*) as count from contacts where tenant_id = $1`, tenant);
    const inbound = await this.count(
      `select count(*) as count from messages where tenant_id = $1 and sender_type = 'customer'`,
      tenant,
    );
    const outbound = await this.count(
      `select count(*) as count from messages where tenant_id = $1 and sender_type = 'agent'`,
      tenant,
    );
    const value = await this.db.query<{ total: number }>(
      `select coalesce(sum(value), 0) as total from deals where tenant_id = $1 and status in ('open', 'active')`,
      [tenant.tenantId],
    );
    const activity = await this.db.query<{ id: string; last_message_text: string | null; updated_at: string }>(
      `select id, last_message_text, updated_at from conversations where tenant_id = $1 order by updated_at desc limit 8`,
      [tenant.tenantId],
    );
    return {
      openConversations: open,
      totalContacts: contacts,
      pipelineValue: Number(value.rows[0]?.total ?? 0),
      inboundMessages: inbound,
      outboundMessages: outbound,
      recentActivity: activity.rows.map((row) => ({
        id: row.id,
        text: row.last_message_text ?? "Conversation updated",
        at: row.updated_at,
      })),
    };
  }

  private async count(sql: string, tenant: TenantContext): Promise<number> {
    const { rows } = await this.db.query<{ count: number }>(sql, [tenant.tenantId]);
    return Number(rows[0]?.count ?? 0);
  }
}
