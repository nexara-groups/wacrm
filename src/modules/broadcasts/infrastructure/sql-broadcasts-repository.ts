import type { TenantContext } from "../../../core/context";
import type { DatabaseProvider, Row } from "../../../core/database";
import type { BroadcastsRepository } from "../domain/repositories";
import type { AudienceContact, AudienceFilter, BroadcastRecipientRow, BroadcastRecord } from "../domain/types";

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
    return (await this.get(tenant, record.id)) ?? record;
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
        `insert into broadcast_recipients (id, tenant_id, broadcast_id, contact_id, status) values ($1, $2, $3, $4, 'queued')`,
        [crypto.randomUUID(), tenant.tenantId, broadcastId, contactId],
      );
    }
  }

  async listPendingRecipients(tenant: TenantContext, broadcastId: string) {
    const { rows } = await this.db.query<{ id: string; contact_id: string; phone: string; name: string | null }>(
      `select r.id, r.contact_id, c.phone, c.name
       from broadcast_recipients r
       join contacts c on c.id = r.contact_id and c.tenant_id = r.tenant_id
       where r.tenant_id = $1 and r.broadcast_id = $2 and r.status in ('pending', 'queued')`,
      [tenant.tenantId, broadcastId],
    );
    return rows.map((row) => ({ id: row.id, contactId: row.contact_id, phone: row.phone, name: row.name }));
  }

  async listRecipients(
    tenant: TenantContext,
    broadcastId: string,
    filters: { status?: string; search?: string } = {},
  ): Promise<BroadcastRecipientRow[]> {
    const status = filters.status && filters.status !== "all" ? filters.status : null;
    const search = filters.search?.trim() ? `%${filters.search.trim()}%` : null;
    const { rows } = await this.db.query<RecipientRow>(
      `select r.id, r.contact_id, c.name, c.phone, r.status, r.wamid, r.sent_at, r.delivered_at, r.read_at, r.error_message
       from broadcast_recipients r
       join contacts c on c.id = r.contact_id and c.tenant_id = r.tenant_id
       where r.tenant_id = $1 and r.broadcast_id = $2
         and ($3 is null or r.status = $3 or ($3 = 'queued' and r.status = 'pending'))
         and ($4 is null or c.name like $4 or c.phone like $4)
       order by c.name is null, c.name, c.phone`,
      [tenant.tenantId, broadcastId, status, search],
    );
    return rows.map((row) => ({
      id: row.id,
      contactId: row.contact_id,
      name: row.name,
      phone: row.phone,
      status: row.status === "pending" ? "queued" : row.status,
      wamid: row.wamid,
      sentAt: row.sent_at,
      deliveredAt: row.delivered_at,
      readAt: row.read_at,
      errorMessage: row.error_message,
    }));
  }

  async markRecipient(tenant: TenantContext, recipientId: string, status: string, wamid?: string, error?: string): Promise<void> {
    await this.db.query(
      `update broadcast_recipients set
         status = $3,
         wamid = coalesce($4, wamid),
         error_message = $5,
         sent_at = case when $3 in ('sent', 'delivered', 'read') then coalesce(sent_at, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) else sent_at end,
         delivered_at = case when $3 in ('delivered', 'read') then coalesce(delivered_at, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) else delivered_at end,
         read_at = case when $3 = 'read' then coalesce(read_at, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) else read_at end
       where tenant_id = $1 and id = $2`,
      [tenant.tenantId, recipientId, status, wamid ?? null, error ?? null],
    );
  }

  async updateRecipientByWamid(
    tenant: TenantContext,
    wamid: string,
    status: string,
    error?: string | null,
  ): Promise<string | null> {
    const { rows } = await this.db.query<{ id: string; broadcast_id: string; status: string }>(
      `select id, broadcast_id, status from broadcast_recipients where tenant_id = $1 and wamid = $2 limit 1`,
      [tenant.tenantId, wamid],
    );
    const current = rows[0];
    if (!current) return null;
    if (!shouldAdvance(current.status, status)) return current.broadcast_id;
    await this.markRecipient(tenant, current.id, status, wamid, error ?? undefined);
    return current.broadcast_id;
  }

  async refreshCounts(tenant: TenantContext, broadcastId: string): Promise<void> {
    const { rows } = await this.db.query<{ status: string; count: number }>(
      `select case when status = 'pending' then 'queued' else status end as status, count(*) as count
       from broadcast_recipients
       where tenant_id = $1 and broadcast_id = $2
       group by case when status = 'pending' then 'queued' else status end`,
      [tenant.tenantId, broadcastId],
    );
    const counts = Object.fromEntries(rows.map((row) => [row.status, Number(row.count)]));
    const sent = (counts.sent ?? 0) + (counts.delivered ?? 0) + (counts.read ?? 0);
    const failed = counts.failed ?? 0;
    const pending = (counts.queued ?? 0) + (counts.pending ?? 0) + (counts.sending ?? 0);
    const current = (await this.get(tenant, broadcastId))?.status ?? "sent";
    const status =
      pending === 0 && current !== "draft" && current !== "scheduled" && current !== "failed"
        ? failed > 0
          ? "completed_with_errors"
          : "completed"
        : current;
    await this.updateStatus(tenant, broadcastId, status, {
      sentCount: sent,
      deliveredCount: (counts.delivered ?? 0) + (counts.read ?? 0),
      readCount: counts.read ?? 0,
      failedCount: failed,
    });
  }

  async claimDueBroadcast(tenant: TenantContext, broadcastId: string): Promise<boolean> {
    const result = await this.db.query(
      `update broadcasts set status = 'sending', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       where tenant_id = $1 and id = $2 and status in ('scheduled', 'queued')`,
      [tenant.tenantId, broadcastId],
    );
    return result.rowCount > 0;
  }

  async resetFailedRecipients(tenant: TenantContext, broadcastId: string): Promise<number> {
    const result = await this.db.query(
      `update broadcast_recipients
       set status = 'queued', error_message = null, wamid = null
       where tenant_id = $1 and broadcast_id = $2 and status = 'failed'`,
      [tenant.tenantId, broadcastId],
    );
    return result.rowCount;
  }

  async dueBroadcasts(nowIso: string): Promise<Array<{ tenantId: string; id: string }>> {
    const { rows } = await this.db.query<{ tenant_id: string; id: string }>(
      `select tenant_id, id from broadcasts
       where status in ('scheduled', 'queued', 'sending') and (scheduled_at is null or scheduled_at <= $1)
       /* no-tenant */`,
      [nowIso],
    );
    return rows.map((row) => ({ tenantId: row.tenant_id, id: row.id }));
  }

  async resolveAudience(tenant: TenantContext, filter: AudienceFilter): Promise<AudienceContact[]> {
    if (filter.type === "contacts" && filter.contactIds?.length) {
      const contacts: AudienceContact[] = [];
      for (const id of filter.contactIds) {
        const { rows } = await this.db.query<AudienceRow>(
          `select id, phone, name, opted_out from contacts where tenant_id = $1 and id = $2`,
          [tenant.tenantId, id],
        );
        if (rows[0]) contacts.push(toAudience(rows[0]));
      }
      return contacts;
    }
    const tagIds = [...(filter.tagIds ?? []), ...(filter.tagId ? [filter.tagId] : [])];
    if (filter.type === "tag" && tagIds.length > 0) {
      const contacts: AudienceContact[] = [];
      const seen = new Set<string>();
      for (const tagId of tagIds) {
        const { rows } = await this.db.query<AudienceRow>(
          `select c.id, c.phone, c.name, c.opted_out from contacts c
           join contact_tags ct on ct.contact_id = c.id and ct.tenant_id = c.tenant_id
           where c.tenant_id = $1 and ct.tag_id = $2`,
          [tenant.tenantId, tagId],
        );
        for (const row of rows) {
          if (seen.has(row.id)) continue;
          seen.add(row.id);
          contacts.push(toAudience(row));
        }
      }
      return contacts;
    }
    const { rows } = await this.db.query<AudienceRow>(
      `select id, phone, name, opted_out from contacts where tenant_id = $1`,
      [tenant.tenantId],
    );
    return rows.map(toAudience);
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
  created_at?: string;
}

interface RecipientRow extends Row {
  id: string;
  contact_id: string;
  name: string | null;
  phone: string;
  status: string;
  wamid: string | null;
  sent_at: string | null;
  delivered_at: string | null;
  read_at: string | null;
  error_message: string | null;
}

interface AudienceRow extends Row {
  id: string;
  phone: string;
  name: string | null;
  opted_out?: number | null;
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
    createdAt: row.created_at,
  };
}

function toAudience(row: AudienceRow): AudienceContact {
  return {
    id: row.id,
    phone: row.phone,
    name: row.name,
    optedOut: Number(row.opted_out ?? 0) === 1,
  };
}

const STATUS_RANK: Record<string, number> = {
  pending: 0,
  queued: 0,
  sent: 1,
  delivered: 2,
  read: 3,
  failed: 4,
};

function shouldAdvance(current: string, next: string): boolean {
  if (next === "failed") return current !== "read";
  return (STATUS_RANK[next] ?? 0) >= (STATUS_RANK[current] ?? 0);
}
