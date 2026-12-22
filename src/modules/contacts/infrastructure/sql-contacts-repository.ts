import type { TenantContext } from "../../../core/context";
import type { DatabaseProvider, Row } from "../../../core/database";
import type { ContactListQuery, ContactsRepository } from "../domain/repositories";
import type {
  ContactDetail,
  ContactRecord,
  ContactWriteInput,
  CustomFieldRecord,
  TagRecord,
} from "../domain/types";

interface ContactRow extends Row {
  id: string;
  tenant_id: string;
  phone: string;
  name: string | null;
  email: string | null;
  company: string | null;
  avatar_url: string | null;
  opted_out?: number | null;
  created_at: string;
  updated_at: string;
}

export class SqlContactsRepository implements ContactsRepository {
  constructor(private readonly db: DatabaseProvider) {}

  async list(tenant: TenantContext, query: ContactListQuery = {}): Promise<ContactRecord[]> {
    const search = query.search?.trim() ? `%${query.search.trim()}%` : null;
    const { rows } = await this.db.query<ContactRow>(
      `select c.* from contacts c
       where c.tenant_id = $1
         and ($2 is null or c.name like $2 or c.phone like $2 or ifnull(c.email, '') like $2 or ifnull(c.company, '') like $2)
         and ($3 is null or exists (
           select 1 from contact_tags ct where ct.tenant_id = $1 and ct.contact_id = c.id and ct.tag_id = $3
         ))
       order by c.updated_at desc`,
      [tenant.tenantId, search, query.tagId ?? null],
    );
    const contacts: ContactRecord[] = [];
    for (const row of rows) {
      contacts.push({ ...toContact(row), tags: await this.tagsFor(tenant, row.id) });
    }
    return contacts;
  }

  async get(tenant: TenantContext, contactId: string): Promise<ContactDetail | null> {
    const { rows } = await this.db.query<ContactRow>(
      `select * from contacts where tenant_id = $1 and id = $2 limit 1`,
      [tenant.tenantId, contactId],
    );
    if (!rows[0]) return null;
    const notes = await this.db.query<{
      id: string;
      tenant_id: string;
      contact_id: string;
      user_id: string | null;
      note_text: string;
      created_at: string;
    }>(
      `select * from contact_notes where tenant_id = $1 and contact_id = $2 order by created_at desc`,
      [tenant.tenantId, contactId],
    );
    const values = await this.db.query<{ custom_field_id: string; value: string | null }>(
      `select custom_field_id, value from contact_custom_values where tenant_id = $1 and contact_id = $2`,
      [tenant.tenantId, contactId],
    );
    const customValues: Record<string, string> = {};
    for (const value of values.rows) {
      if (value.value) customValues[value.custom_field_id] = value.value;
    }
    return {
      ...toContact(rows[0]),
      tags: await this.tagsFor(tenant, contactId),
      notes: notes.rows.map((note) => ({
        id: note.id,
        tenantId: note.tenant_id,
        contactId: note.contact_id,
        userId: note.user_id,
        noteText: note.note_text,
        createdAt: note.created_at,
      })),
      customValues,
    };
  }

  async findByPhone(tenant: TenantContext, phone: string): Promise<ContactRecord | null> {
    const { rows } = await this.db.query<ContactRow>(
      `select * from contacts where tenant_id = $1 and phone = $2 limit 1`,
      [tenant.tenantId, phone],
    );
    return rows[0] ? { ...toContact(rows[0]), tags: await this.tagsFor(tenant, rows[0].id) } : null;
  }

  async create(
    tenant: TenantContext,
    input: ContactWriteInput & { id: string; phone: string },
  ): Promise<ContactRecord> {
    await this.db.query(
      `insert into contacts (id, tenant_id, phone, name, email, company, opted_out) values ($1, $2, $3, $4, $5, $6, $7)`,
      [input.id, tenant.tenantId, input.phone, input.name ?? null, input.email ?? null, input.company ?? null, input.optedOut ? 1 : 0],
    );
    const created = await this.findByPhone(tenant, input.phone);
    if (!created) throw new Error("Contact insert returned no row");
    return created;
  }

  async update(tenant: TenantContext, contactId: string, input: ContactWriteInput): Promise<ContactRecord | null> {
    await this.db.query(
      `update contacts set phone = $3, name = $4, email = $5, company = $6, opted_out = coalesce($7, opted_out), updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       where tenant_id = $1 and id = $2`,
      [
        tenant.tenantId,
        contactId,
        input.phone,
        input.name ?? null,
        input.email ?? null,
        input.company ?? null,
        input.optedOut === undefined ? null : input.optedOut ? 1 : 0,
      ],
    );
    const detail = await this.get(tenant, contactId);
    return detail;
  }

  async delete(tenant: TenantContext, contactId: string): Promise<void> {
    await this.db.query(`delete from contact_tags where tenant_id = $1 and contact_id = $2`, [tenant.tenantId, contactId]);
    await this.db.query(`delete from contact_notes where tenant_id = $1 and contact_id = $2`, [tenant.tenantId, contactId]);
    await this.db.query(`delete from contact_custom_values where tenant_id = $1 and contact_id = $2`, [
      tenant.tenantId,
      contactId,
    ]);
    await this.db.query(`delete from contacts where tenant_id = $1 and id = $2`, [tenant.tenantId, contactId]);
  }

  async bulkDelete(tenant: TenantContext, contactIds: readonly string[]): Promise<number> {
    let count = 0;
    for (const id of contactIds) {
      await this.delete(tenant, id);
      count += 1;
    }
    return count;
  }

  async listTags(tenant: TenantContext): Promise<TagRecord[]> {
    const { rows } = await this.db.query<{ id: string; tenant_id: string; name: string; color: string }>(
      `select id, tenant_id, name, color from tags where tenant_id = $1 order by name`,
      [tenant.tenantId],
    );
    return rows.map((row) => ({ id: row.id, tenantId: row.tenant_id, name: row.name, color: row.color }));
  }

  async createTag(tenant: TenantContext, input: { id: string; name: string; color: string }): Promise<TagRecord> {
    await this.db.query(`insert into tags (id, tenant_id, name, color) values ($1, $2, $3, $4)`, [
      input.id,
      tenant.tenantId,
      input.name,
      input.color,
    ]);
    return { id: input.id, tenantId: tenant.tenantId, name: input.name, color: input.color };
  }

  async deleteTag(tenant: TenantContext, tagId: string): Promise<void> {
    await this.db.query(`delete from contact_tags where tenant_id = $1 and tag_id = $2`, [tenant.tenantId, tagId]);
    await this.db.query(`delete from tags where tenant_id = $1 and id = $2`, [tenant.tenantId, tagId]);
  }

  async setContactTags(tenant: TenantContext, contactId: string, tagIds: readonly string[]): Promise<void> {
    await this.db.query(`delete from contact_tags where tenant_id = $1 and contact_id = $2`, [tenant.tenantId, contactId]);
    for (const tagId of tagIds) {
      await this.db.query(
        `insert into contact_tags (id, tenant_id, contact_id, tag_id) values ($1, $2, $3, $4)`,
        [crypto.randomUUID(), tenant.tenantId, contactId, tagId],
      );
    }
  }

  async bulkAddTag(tenant: TenantContext, contactIds: readonly string[], tagId: string): Promise<void> {
    for (const contactId of contactIds) {
      await this.db.query(
        `insert or ignore into contact_tags (id, tenant_id, contact_id, tag_id) values ($1, $2, $3, $4)`,
        [crypto.randomUUID(), tenant.tenantId, contactId, tagId],
      );
    }
  }

  async listCustomFields(tenant: TenantContext): Promise<CustomFieldRecord[]> {
    const { rows } = await this.db.query<{
      id: string;
      tenant_id: string;
      field_name: string;
      field_type: string;
      field_options: string | null;
    }>(`select * from custom_fields where tenant_id = $1 order by field_name`, [tenant.tenantId]);
    return rows.map((row) => ({
      id: row.id,
      tenantId: row.tenant_id,
      fieldName: row.field_name,
      fieldType: row.field_type,
      fieldOptions: row.field_options,
    }));
  }

  async createCustomField(
    tenant: TenantContext,
    input: { id: string; fieldName: string; fieldType: string; fieldOptions?: string | null },
  ): Promise<CustomFieldRecord> {
    await this.db.query(
      `insert into custom_fields (id, tenant_id, field_name, field_type, field_options) values ($1, $2, $3, $4, $5)`,
      [input.id, tenant.tenantId, input.fieldName, input.fieldType, input.fieldOptions ?? null],
    );
    return {
      id: input.id,
      tenantId: tenant.tenantId,
      fieldName: input.fieldName,
      fieldType: input.fieldType,
      fieldOptions: input.fieldOptions ?? null,
    };
  }

  async setCustomValue(tenant: TenantContext, contactId: string, fieldId: string, value: string): Promise<void> {
    await this.db.query(
      `insert into contact_custom_values (id, tenant_id, contact_id, custom_field_id, value)
       values ($1, $2, $3, $4, $5)
       on conflict(tenant_id, contact_id, custom_field_id) do update set value = excluded.value`,
      [crypto.randomUUID(), tenant.tenantId, contactId, fieldId, value],
    );
  }

  async addNote(
    tenant: TenantContext,
    input: { id: string; contactId: string; userId: string | null; noteText: string },
  ): Promise<void> {
    await this.db.query(
      `insert into contact_notes (id, tenant_id, contact_id, user_id, note_text) values ($1, $2, $3, $4, $5)`,
      [input.id, tenant.tenantId, input.contactId, input.userId, input.noteText],
    );
  }

  private async tagsFor(tenant: TenantContext, contactId: string): Promise<TagRecord[]> {
    const { rows } = await this.db.query<{ id: string; tenant_id: string; name: string; color: string }>(
      `select t.id, t.tenant_id, t.name, t.color
       from tags t
       join contact_tags ct on ct.tag_id = t.id and ct.tenant_id = t.tenant_id
       where ct.tenant_id = $1 and ct.contact_id = $2
       order by t.name`,
      [tenant.tenantId, contactId],
    );
    return rows.map((row) => ({ id: row.id, tenantId: row.tenant_id, name: row.name, color: row.color }));
  }
}

function toContact(row: ContactRow): Omit<ContactRecord, "tags"> {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    phone: row.phone,
    name: row.name,
    email: row.email,
    company: row.company,
    avatarUrl: row.avatar_url,
    optedOut: Number(row.opted_out ?? 0) === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
