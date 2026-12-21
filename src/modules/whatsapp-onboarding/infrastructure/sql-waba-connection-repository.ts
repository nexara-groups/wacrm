import type { TenantContext } from "../../../core/context";
import type { DatabaseProvider, Row } from "../../../core/database";
import type { WabaConnectionRepository } from "../domain/repositories";
import type {
  ConnectionStatus,
  OnboardingMethod,
  PhoneNumberLookup,
  WabaConnectionRecord,
} from "../domain/types";

interface WabaRow extends Row {
  id: string;
  tenant_id: string;
  waba_id: string;
  business_id: string | null;
  phone_number_id: string;
  display_phone_number: string | null;
  verified_name: string | null;
  encrypted_access_token: string;
  onboarding_method: string;
  status: string;
  token_expires_at: string | null;
  webhook_subscribed_at: string | null;
  created_at: string;
  updated_at: string;
}

export class SqlWabaConnectionRepository implements WabaConnectionRepository {
  constructor(private readonly db: DatabaseProvider) {}

  async findActive(tenant: TenantContext): Promise<WabaConnectionRecord | null> {
    const { rows } = await this.db.query<WabaRow>(
      `select * from waba_connections where tenant_id = $1 and status = 'connected' order by updated_at desc limit 1`,
      [tenant.tenantId],
    );
    return rows[0] ? toRecord(rows[0]) : null;
  }

  async findByPhoneNumberId(
    tenant: TenantContext,
    phoneNumberId: string,
  ): Promise<WabaConnectionRecord | null> {
    const { rows } = await this.db.query<WabaRow>(
      `select * from waba_connections where tenant_id = $1 and phone_number_id = $2 limit 1`,
      [tenant.tenantId, phoneNumberId],
    );
    return rows[0] ? toRecord(rows[0]) : null;
  }

  async findTenantByPhoneNumberId(phoneNumberId: string): Promise<PhoneNumberLookup | null> {
    const { rows } = await this.db.query<WabaRow>(
      `select tenant_id, phone_number_id, waba_id, encrypted_access_token
       from waba_connections
       where phone_number_id = $1 and status = 'connected'
       limit 1 /* no-tenant */`,
      [phoneNumberId],
    );
    const row = rows[0];
    if (!row) return null;
    return {
      tenantId: row.tenant_id,
      phoneNumberId: row.phone_number_id,
      wabaId: row.waba_id,
      encryptedAccessToken: row.encrypted_access_token,
    };
  }

  async findTenantByWabaId(wabaId: string): Promise<PhoneNumberLookup | null> {
    const { rows } = await this.db.query<WabaRow>(
      `select tenant_id, phone_number_id, waba_id, encrypted_access_token
       from waba_connections
       where waba_id = $1 and status = 'connected'
       limit 1 /* no-tenant */`,
      [wabaId],
    );
    const row = rows[0];
    if (!row) return null;
    return {
      tenantId: row.tenant_id,
      phoneNumberId: row.phone_number_id,
      wabaId: row.waba_id,
      encryptedAccessToken: row.encrypted_access_token,
    };
  }

  async upsert(
    tenant: TenantContext,
    record: Omit<WabaConnectionRecord, "createdAt" | "updatedAt">,
  ): Promise<WabaConnectionRecord> {
    await this.db.query(
      `insert into waba_connections (
         id, tenant_id, waba_id, business_id, phone_number_id, display_phone_number, verified_name,
         encrypted_access_token, onboarding_method, status, token_expires_at, webhook_subscribed_at, updated_at
       ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
       on conflict(phone_number_id) do update set
         waba_id = excluded.waba_id,
         business_id = excluded.business_id,
         display_phone_number = excluded.display_phone_number,
         verified_name = excluded.verified_name,
         encrypted_access_token = excluded.encrypted_access_token,
         onboarding_method = excluded.onboarding_method,
         status = excluded.status,
         token_expires_at = excluded.token_expires_at,
         webhook_subscribed_at = excluded.webhook_subscribed_at,
         updated_at = excluded.updated_at
       where waba_connections.tenant_id = $2`,
      [
        record.id,
        tenant.tenantId,
        record.wabaId,
        record.businessId,
        record.phoneNumberId,
        record.displayPhoneNumber,
        record.verifiedName,
        record.encryptedAccessToken,
        record.onboardingMethod,
        record.status,
        record.tokenExpiresAt,
        record.webhookSubscribedAt,
      ],
    );
    const saved = await this.findByPhoneNumberId(tenant, record.phoneNumberId);
    if (!saved) throw new Error("WABA connection upsert returned no row");
    return saved;
  }

  async disconnect(tenant: TenantContext): Promise<void> {
    await this.db.query(
      `update waba_connections
       set status = 'disconnected', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       where tenant_id = $1 and status = 'connected'`,
      [tenant.tenantId],
    );
  }
}

function toRecord(row: WabaRow): WabaConnectionRecord {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    wabaId: row.waba_id,
    businessId: row.business_id,
    phoneNumberId: row.phone_number_id,
    displayPhoneNumber: row.display_phone_number,
    verifiedName: row.verified_name,
    encryptedAccessToken: row.encrypted_access_token,
    onboardingMethod: row.onboarding_method as OnboardingMethod,
    status: row.status as ConnectionStatus,
    tokenExpiresAt: row.token_expires_at,
    webhookSubscribedAt: row.webhook_subscribed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
