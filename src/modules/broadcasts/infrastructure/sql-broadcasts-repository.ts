import type { TenantContext } from "../../../core/context";
import type { DatabaseProvider, Row } from "../../../core/database";
import type { BroadcastsRepository } from "../domain/repositories";
import type { BroadcastRecord } from "../domain/types";

export class SqlBroadcastsRepository implements BroadcastsRepository {
  constructor(private readonly db: DatabaseProvider) {}

  async list(tenant: TenantContext): Promise<BroadcastRecord[]> {
    const { rows } = await this.db.query<BroadcastRow>(
      `select * from broadcasts where tenant_id = $1 order by created_at desc`,
      [tenant.tenantId],
    );
    return rows.map(toRecord);
  }

  async get(tenant: TenantContext, id: string): Promise<BroadcastRecord | null> {
    const { rows } = await this.db.query<BroadcastRow>(
      `select * from broadcasts where tenant_id = $1 and id = $2 limit 1`,
      [tenant.tenantId, id],
    );
    return rows[0] ? toRecord(rows[0]) : null;
  }

  async create(tenant: TenantContext, record: BroadcastRecord): Promise<BroadcastRecord> {
    await this.db.query(
      `insert into broadcasts (
         id, tenant_id, name, template_name, template_language, template_variables, audience_filter,
         scheduled_at, status, total_recipients
       ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        record.id,
        tenant.tenantId,
        record.name,
        record.templateName,
        record.templateLanguage,
        record.templateVariables,
        record.audienceFilter,
        record.scheduledAt,
        record.status,
        record.totalRecipients,
      ],
    );
    return record;
  }

  async updateStatus(tenant: TenantContext, id: string, status: string, counts: Partial<BroadcastRecord> = {}): Promise<void> {
    await this.db.query(
      `update broadcasts set
         status = $3,
         sent_count = coalesce($4, sent_count),
         delivered_count = coalesce($5, delivered_count),
         read_count = coalesce($6, read_count),
         failed_count = coalesce($7, failed_count),
         updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       where tenant_id = $1 and id = $2`,
      [tenant.tenantId, id, status, counts.sentCount ?? null, counts.deliveredCount ?? null, counts.readCount ?? null, counts.failedCount ?? null],
    );
  }

  async addRecipients(tenant: TenantContext, broadcastId: string, contactIds: readonly string[]): Promise<void> {
    for (const contactId of contactIds) {
      await this.db.query(
        `insert into broadcast_recipients (id, tenant_id, broadcast_id, contact_id, status) values ($1, $2, $3, $4, 'pending')`,
        [crypto.randomUUID(), tenant.tenantId, broadcastId, contactId],
      );
    }
  }

  async listPendingRecipients(tenant: TenantContext, broadcastId: string) {
    const { rows } = await this.db.query<{ id: string; contact_id: string; phone: string; name: string | null }>(
      `select r.id, r.contact_id, c.phone, c.name
       from broadcast_recipients r
       join contacts c on c.id = r.contact_id and c.tenant_id = r.tenant_id
       where r.tenant_id = $1 and r.broadcast_id = $2 and r.status = 'pending'`,
      [tenant.tenantId, broadcastId],
    );
    return rows.map((row) => ({ id: row.id, contactId: row.contact_id, phone: row.phone, name: row.name }));
  }

  async markRecipient(tenant: TenantContext, recipientId: string, status: string, wamid?: string, error?: string): Promise<void> {
    await this.db.query(
      `update broadcast_recipients set status = $3, wamid = coalesce($4, wamid), error_message = $5,
         sent_at = case when $3 = 'sent' then strftime('%Y-%m-%dT%H:%M:%fZ', 'now') else sent_at end
       where tenant_id = $1 and id = $2`,
      [tenant.tenantId, recipientId, status, wamid ?? null, error ?? null],
    );
  }

  async dueBroadcasts(nowIso: string): Promise<Array<{ tenantId: string; id: string }>> {
    const { rows } = await this.db.query<{ tenant_id: string; id: string }>(
      `select tenant_id, id from broadcasts
       where status in ('scheduled', 'queued') and (scheduled_at is null or scheduled_at <= $1)
       /* no-tenant */`,
      [nowIso],
    );
    return rows.map((row) => ({ tenantId: row.tenant_id, id: row.id }));
  }

  async resolveAudience(tenant: TenantContext, filter: { type: string; tagId?: string; contactIds?: readonly string[] }) {
    if (filter.type === "contacts" && filter.contactIds?.length) {
      const contacts = [];
      for (const id of filter.contactIds) {
        const { rows } = await this.db.query<{ id: string; phone: string; name: string | null }>(
          `select id, phone, name from contacts where tenant_id = $1 and id = $2`,
          [tenant.tenantId, id],
        );
        if (rows[0]) contacts.push(rows[0]);
      }
      return contacts;
    }
    if (filter.type === "tag" && filter.tagId) {
      const { rows } = await this.db.query<{ id: string; phone: string; name: string | null }>(
        `select c.id, c.phone, c.name from contacts c
         join contact_tags ct on ct.contact_id = c.id and ct.tenant_id = c.tenant_id
         where c.tenant_id = $1 and ct.tag_id = $2`,
        [tenant.tenantId, filter.tagId],
      );
      return rows;
    }
    const { rows } = await this.db.query<{ id: string; phone: string; name: string | null }>(
      `select id, phone, name from contacts where tenant_id = $1`,
      [tenant.tenantId],
    );
    return rows;
  }
}

interface BroadcastRow extends Row {
  id: string;
  tenant_id: string;
  name: string;
  template_name: string;
  template_language: string;
  template_variables: string | null;
  audience_filter: string | null;
  scheduled_at: string | null;
  status: string;
  total_recipients: number;
  sent_count: number;
  delivered_count: number;
  read_count: number;
  failed_count: number;
}

function toRecord(row: BroadcastRow): BroadcastRecord {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    name: row.name,
    templateName: row.template_name,
    templateLanguage: row.template_language,
    templateVariables: row.template_variables,
    audienceFilter: row.audience_filter,
    scheduledAt: row.scheduled_at,
    status: row.status,
    totalRecipients: Number(row.total_recipients),
    sentCount: Number(row.sent_count),
    deliveredCount: Number(row.delivered_count),
    readCount: Number(row.read_count),
    failedCount: Number(row.failed_count),
  };
}
