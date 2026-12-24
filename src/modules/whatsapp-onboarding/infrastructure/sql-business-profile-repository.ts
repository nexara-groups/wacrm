import type { TenantContext } from "../../../core/context";
import type { DatabaseProvider, Row } from "../../../core/database";
import type { WhatsAppBusinessProfileRepository } from "../domain/repositories";
import type { WhatsAppBusinessProfileRecord } from "../domain/types";

interface ProfileRow extends Row {
  tenant_id: string;
  phone_number_id: string;
  about: string | null;
  description: string | null;
  vertical: string | null;
  address: string | null;
  email: string | null;
  websites_json: string | null;
  profile_picture_url: string | null;
  profile_picture_r2_key: string | null;
  last_synced_at: string | null;
  updated_at: string;
}

export class SqlWhatsAppBusinessProfileRepository implements WhatsAppBusinessProfileRepository {
  constructor(private readonly db: DatabaseProvider) {}

  async find(
    tenant: TenantContext,
    phoneNumberId: string,
  ): Promise<WhatsAppBusinessProfileRecord | null> {
    const { rows } = await this.db.query<ProfileRow>(
      `select * from whatsapp_business_profiles where tenant_id = $1 and phone_number_id = $2 limit 1`,
      [tenant.tenantId, phoneNumberId],
    );
    return rows[0] ? toRecord(rows[0]) : null;
  }

  async upsert(
    tenant: TenantContext,
    record: WhatsAppBusinessProfileRecord,
  ): Promise<WhatsAppBusinessProfileRecord> {
    await this.db.query(
      `insert into whatsapp_business_profiles (
         tenant_id, phone_number_id, about, description, vertical, address, email, websites_json,
         profile_picture_url, profile_picture_r2_key, last_synced_at, updated_at
       ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
       on conflict(tenant_id, phone_number_id) do update set
         about = excluded.about,
         description = excluded.description,
         vertical = excluded.vertical,
         address = excluded.address,
         email = excluded.email,
         websites_json = excluded.websites_json,
         profile_picture_url = excluded.profile_picture_url,
         profile_picture_r2_key = excluded.profile_picture_r2_key,
         last_synced_at = excluded.last_synced_at,
         updated_at = excluded.updated_at`,
      [
        tenant.tenantId,
        record.phoneNumberId,
        record.about,
        record.description,
        record.vertical,
        record.address,
        record.email,
        JSON.stringify(record.websites),
        record.profilePictureUrl,
        record.profilePictureR2Key,
        record.lastSyncedAt,
      ],
    );
    const saved = await this.find(tenant, record.phoneNumberId);
    if (!saved) throw new Error("Business profile upsert returned no row");
    return saved;
  }
}

function toRecord(row: ProfileRow): WhatsAppBusinessProfileRecord {
  let websites: string[] = [];
  if (row.websites_json) {
    try {
      const parsed = JSON.parse(row.websites_json) as unknown;
      if (Array.isArray(parsed)) websites = parsed.filter((item): item is string => typeof item === "string");
    } catch {
      websites = [];
    }
  }
  return {
    tenantId: row.tenant_id,
    phoneNumberId: row.phone_number_id,
    about: row.about,
    description: row.description,
    vertical: row.vertical,
    address: row.address,
    email: row.email,
    websites,
    profilePictureUrl: row.profile_picture_url,
    profilePictureR2Key: row.profile_picture_r2_key,
    lastSyncedAt: row.last_synced_at,
    updatedAt: row.updated_at,
  };
}
