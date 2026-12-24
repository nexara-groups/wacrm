import type { TenantContext } from "../../../core/context";
import type { DatabaseProvider, Row } from "../../../core/database";
import type { TemplatesRepository } from "../domain/repositories";
import type { TemplateRecord } from "../domain/types";

interface TemplateRow extends Row {
  id: string;
  tenant_id: string;
  name: string;
  category: string;
  language: string;
  header_type: string | null;
  header_content: string | null;
  body_text: string;
  footer_text: string | null;
  buttons_json: string | null;
  status: string;
  meta_template_id: string | null;
  rejection_reason?: string | null;
  created_at: string;
  updated_at: string;
}

export class SqlTemplatesRepository implements TemplatesRepository {
  constructor(private readonly db: DatabaseProvider) {}

  async list(
    tenant: TenantContext,
    filters: { status?: string; category?: string; language?: string } = {},
  ): Promise<TemplateRecord[]> {
    const { rows } = await this.db.query<TemplateRow>(
      `select * from message_templates
       where tenant_id = $1
         and ($2 is null or status = $2)
         and ($3 is null or category = $3)
         and ($4 is null or language = $4)
       order by updated_at desc`,
      [tenant.tenantId, filters.status ?? null, filters.category ?? null, filters.language ?? null],
    );
    return rows.map(toRecord);
  }

  async get(tenant: TenantContext, id: string): Promise<TemplateRecord | null> {
    const { rows } = await this.db.query<TemplateRow>(
      `select * from message_templates where tenant_id = $1 and id = $2 limit 1`,
      [tenant.tenantId, id],
    );
    return rows[0] ? toRecord(rows[0]) : null;
  }

  async upsert(tenant: TenantContext, record: TemplateRecord): Promise<TemplateRecord> {
    try {
      await this.db.query(
        `insert into message_templates (
           id, tenant_id, name, category, language, header_type, header_content, body_text, footer_text,
           buttons_json, status, meta_template_id, rejection_reason, updated_at
         ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
         on conflict(tenant_id, name, language) do update set
           category = excluded.category,
           header_type = excluded.header_type,
           header_content = excluded.header_content,
           body_text = excluded.body_text,
           footer_text = excluded.footer_text,
           buttons_json = excluded.buttons_json,
           status = excluded.status,
           meta_template_id = excluded.meta_template_id,
           rejection_reason = excluded.rejection_reason,
           updated_at = excluded.updated_at`,
        [
          record.id,
          tenant.tenantId,
          record.name,
          record.category,
          record.language,
          record.headerType,
          record.headerContent,
          record.bodyText,
          record.footerText,
          record.buttonsJson,
          record.status,
          record.metaTemplateId,
          record.rejectionReason,
        ],
      );
    } catch (error) {
      if (!isMissingRejectionColumn(error)) throw error;
      await this.db.query(
        `insert into message_templates (
           id, tenant_id, name, category, language, header_type, header_content, body_text, footer_text,
           buttons_json, status, meta_template_id, updated_at
         ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
         on conflict(tenant_id, name, language) do update set
           category = excluded.category,
           header_type = excluded.header_type,
           header_content = excluded.header_content,
           body_text = excluded.body_text,
           footer_text = excluded.footer_text,
           buttons_json = excluded.buttons_json,
           status = excluded.status,
           meta_template_id = excluded.meta_template_id,
           updated_at = excluded.updated_at`,
        [
          record.id,
          tenant.tenantId,
          record.name,
          record.category,
          record.language,
          record.headerType,
          record.headerContent,
          record.bodyText,
          record.footerText,
          record.buttonsJson,
          record.status,
          record.metaTemplateId,
        ],
      );
    }
    const saved = (await this.list(tenant)).find((item) => item.name === record.name && item.language === record.language);
    if (!saved) throw new Error("Template upsert returned no row");
    return saved;
  }

  async updateContent(tenant: TenantContext, record: TemplateRecord): Promise<TemplateRecord> {
    try {
      await this.db.query(
        `update message_templates set
           category = $3,
           header_type = $4,
           header_content = $5,
           body_text = $6,
           footer_text = $7,
           buttons_json = $8,
           status = $9,
           rejection_reason = $10,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
         where tenant_id = $1 and id = $2`,
        [
          tenant.tenantId,
          record.id,
          record.category,
          record.headerType,
          record.headerContent,
          record.bodyText,
          record.footerText,
          record.buttonsJson,
          record.status,
          record.rejectionReason,
        ],
      );
    } catch (error) {
      if (!isMissingRejectionColumn(error)) throw error;
      await this.db.query(
        `update message_templates set
           category = $3,
           header_type = $4,
           header_content = $5,
           body_text = $6,
           footer_text = $7,
           buttons_json = $8,
           status = $9,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
         where tenant_id = $1 and id = $2`,
        [
          tenant.tenantId,
          record.id,
          record.category,
          record.headerType,
          record.headerContent,
          record.bodyText,
          record.footerText,
          record.buttonsJson,
          record.status,
        ],
      );
    }
    const saved = await this.get(tenant, record.id);
    if (!saved) throw new Error("Template update returned no row");
    return saved;
  }

  async updateStatusByName(
    tenant: TenantContext,
    name: string,
    language: string,
    status: string,
    metaTemplateId?: string | null,
    rejectionReason?: string | null,
  ): Promise<void> {
    try {
      await this.db.query(
        `update message_templates
         set status = $4,
             meta_template_id = coalesce($5, meta_template_id),
             rejection_reason = $6,
             updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
         where tenant_id = $1 and name = $2 and language = $3`,
        [tenant.tenantId, name, language, status, metaTemplateId ?? null, rejectionReason ?? null],
      );
    } catch (error) {
      if (!isMissingRejectionColumn(error)) throw error;
      await this.db.query(
        `update message_templates
         set status = $4, meta_template_id = coalesce($5, meta_template_id), updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
         where tenant_id = $1 and name = $2 and language = $3`,
        [tenant.tenantId, name, language, status, metaTemplateId ?? null],
      );
    }
  }

  async delete(tenant: TenantContext, id: string): Promise<void> {
    await this.db.query(`delete from message_templates where tenant_id = $1 and id = $2`, [tenant.tenantId, id]);
  }
}

function toRecord(row: TemplateRow): TemplateRecord {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    name: row.name,
    category: row.category,
    language: row.language,
    headerType: row.header_type,
    headerContent: row.header_content,
    bodyText: row.body_text,
    footerText: row.footer_text,
    buttonsJson: row.buttons_json,
    status: row.status,
    metaTemplateId: row.meta_template_id,
    rejectionReason: row.rejection_reason ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function isMissingRejectionColumn(error: unknown): boolean {
  const parts: string[] = [];
  let current: unknown = error;
  for (let depth = 0; depth < 5 && current; depth += 1) {
    if (current instanceof Error) {
      parts.push(current.message);
      current = current.cause;
      continue;
    }
    parts.push(String(current));
    break;
  }
  const text = parts.join(" ");
  return /rejection_reason/i.test(text) && /(no such column|no column named)/i.test(text);
}
