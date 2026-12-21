import type { TenantContext } from "../../../core/context";
import type { DatabaseProvider, Row } from "../../../core/database";
import type { ApiKeyRecord, PublicApiRepository, WebhookEndpointRecord } from "../domain/repositories";

export class SqlPublicApiRepository implements PublicApiRepository {
  constructor(private readonly db: DatabaseProvider) {}

  async listKeys(tenant: TenantContext): Promise<ApiKeyRecord[]> {
    const { rows } = await this.db.query<{ id: string; tenant_id: string; name: string; key_prefix: string; revoked_at: string | null }>(
      `select id, tenant_id, name, key_prefix, revoked_at from api_keys where tenant_id = $1 order by created_at desc`,
      [tenant.tenantId],
    );
    return rows.map((row) => ({ id: row.id, tenantId: row.tenant_id, name: row.name, keyPrefix: row.key_prefix, revokedAt: row.revoked_at }));
  }

  async createKey(tenant: TenantContext, input: { id: string; name: string; prefix: string; hash: string; createdBy: string }): Promise<ApiKeyRecord> {
    await this.db.query(
      `insert into api_keys (id, tenant_id, name, key_prefix, key_hash, created_by) values ($1, $2, $3, $4, $5, $6)`,
      [input.id, tenant.tenantId, input.name, input.prefix, input.hash, input.createdBy],
    );
    return { id: input.id, tenantId: tenant.tenantId, name: input.name, keyPrefix: input.prefix, revokedAt: null };
  }

  async findByHash(hash: string): Promise<{ tenantId: string; id: string } | null> {
    const { rows } = await this.db.query<{ tenant_id: string; id: string }>(
      `select tenant_id, id from api_keys where key_hash = $1 and revoked_at is null limit 1 /* no-tenant */`,
      [hash],
    );
    return rows[0] ? { tenantId: rows[0].tenant_id, id: rows[0].id } : null;
  }

  async revokeKey(tenant: TenantContext, id: string): Promise<void> {
    await this.db.query(
      `update api_keys set revoked_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') where tenant_id = $1 and id = $2`,
      [tenant.tenantId, id],
    );
  }

  async listWebhooks(tenant: TenantContext): Promise<WebhookEndpointRecord[]> {
    const { rows } = await this.db.query<HookRow>(
      `select id, tenant_id, url, events_json, is_active, encrypted_secret from webhook_endpoints where tenant_id = $1`,
      [tenant.tenantId],
    );
    return rows.map(toHook);
  }

  async createWebhook(tenant: TenantContext, input: { id: string; url: string; events: readonly string[]; encryptedSecret: string }): Promise<WebhookEndpointRecord> {
    await this.db.query(
      `insert into webhook_endpoints (id, tenant_id, url, events_json, is_active, encrypted_secret) values ($1, $2, $3, $4, 1, $5)`,
      [input.id, tenant.tenantId, input.url, JSON.stringify(input.events), input.encryptedSecret],
    );
    return { id: input.id, tenantId: tenant.tenantId, url: input.url, events: input.events, isActive: true, encryptedSecret: input.encryptedSecret };
  }

  async listActiveWebhooks(tenant: TenantContext, eventType: string): Promise<WebhookEndpointRecord[]> {
    const all = await this.listWebhooks(tenant);
    return all.filter((hook) => hook.isActive && (hook.events.includes("*") || hook.events.includes(eventType)));
  }

  async logDelivery(tenant: TenantContext, input: { endpointId: string; eventType: string; status: string; attempt: number; responseCode?: number; error?: string }): Promise<void> {
    await this.db.query(
      `insert into webhook_delivery_logs (id, tenant_id, endpoint_id, event_type, status, attempt, response_code, error_message)
       values ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [crypto.randomUUID(), tenant.tenantId, input.endpointId, input.eventType, input.status, input.attempt, input.responseCode ?? null, input.error ?? null],
    );
  }

  async listDeliveries(tenant: TenantContext) {
    const { rows } = await this.db.query<{ id: string; event_type: string; status: string; created_at: string }>(
      `select id, event_type, status, created_at from webhook_delivery_logs where tenant_id = $1 order by created_at desc limit 100`,
      [tenant.tenantId],
    );
    return rows.map((row) => ({ id: row.id, eventType: row.event_type, status: row.status, createdAt: row.created_at }));
  }
}

interface HookRow extends Row {
  id: string;
  tenant_id: string;
  url: string;
  events_json: string | null;
  is_active: number;
  encrypted_secret: string | null;
}

function toHook(row: HookRow): WebhookEndpointRecord {
  let events: string[] = ["*"];
  try {
    events = row.events_json ? (JSON.parse(row.events_json) as string[]) : ["*"];
  } catch {
    events = ["*"];
  }
  return {
    id: row.id,
    tenantId: row.tenant_id,
    url: row.url,
    events,
    isActive: Number(row.is_active) === 1,
    encryptedSecret: row.encrypted_secret,
  };
}
