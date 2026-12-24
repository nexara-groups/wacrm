import { AppError } from "../../../shared/errors";
import { err, ok, type Result } from "../../../shared/result";
import { isAuthenticated, type RequestContext } from "../../../core/context";
import type { PermissionService } from "../../../core/rbac";
import { combineCountryCodeAndPhone, tryNormalizeE164 } from "../domain/phone";
import type { EventBus } from "../../../core/events";
import type { ContactsRepository } from "../domain/repositories";
import type {
  ContactDetail,
  ContactRecord,
  ContactWriteInput,
  CsvImportSummary,
  CustomFieldRecord,
  TagRecord,
} from "../domain/types";

export class ContactsService {
  constructor(
    private readonly contacts: ContactsRepository,
    private readonly permissions: PermissionService,
    private readonly events?: EventBus,
  ) {}

  async list(ctx: RequestContext, query?: { search?: string; tagId?: string }): Promise<Result<ContactRecord[]>> {
    try {
      const auth = this.require(ctx, "contacts:read");
      return ok(await this.contacts.list({ tenantId: auth.tenantId }, query));
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async get(ctx: RequestContext, contactId: string): Promise<Result<ContactDetail>> {
    try {
      const auth = this.require(ctx, "contacts:read");
      const contact = await this.contacts.get({ tenantId: auth.tenantId }, contactId);
      if (!contact) throw AppError.notFound("Contact not found");
      return ok(contact);
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async create(ctx: RequestContext, input: ContactWriteInput): Promise<Result<ContactRecord>> {
    try {
      const auth = this.require(ctx, "contacts:write");
      const name = requireContactName(input.name);
      const phone = combineCountryCodeAndPhone(input.countryCode, input.phone);
      const existing = await this.contacts.findByPhone({ tenantId: auth.tenantId }, phone);
      if (existing) throw AppError.conflict("A contact with this phone already exists in the workspace.");
      const created = await this.contacts.create(
        { tenantId: auth.tenantId },
        { ...input, id: crypto.randomUUID(), phone, name },
      );
      await this.syncTags(auth.tenantId, created.id, input.tags);
      await this.events?.publish({
        type: "ContactCreated",
        occurredAt: Date.now(),
        tenantId: auth.tenantId,
        contactId: created.id,
      });
      const saved = await this.contacts.get({ tenantId: auth.tenantId }, created.id);
      return ok(saved ?? created);
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async update(ctx: RequestContext, contactId: string, input: ContactWriteInput): Promise<Result<ContactRecord>> {
    try {
      const auth = this.require(ctx, "contacts:write");
      const name = requireContactName(input.name);
      const phone = combineCountryCodeAndPhone(input.countryCode, input.phone);
      const clash = await this.contacts.findByPhone({ tenantId: auth.tenantId }, phone);
      if (clash && clash.id !== contactId) throw AppError.conflict("Another contact already uses this phone.");
      const updated = await this.contacts.update({ tenantId: auth.tenantId }, contactId, { ...input, phone, name });
      if (!updated) throw AppError.notFound("Contact not found");
      await this.syncTags(auth.tenantId, contactId, input.tags);
      const saved = await this.contacts.get({ tenantId: auth.tenantId }, contactId);
      return ok(saved ?? updated);
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async remove(ctx: RequestContext, contactId: string): Promise<Result<{ deleted: true }>> {
    try {
      const auth = this.require(ctx, "contacts:delete");
      await this.contacts.delete({ tenantId: auth.tenantId }, contactId);
      return ok({ deleted: true });
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async bulkDelete(ctx: RequestContext, ids: readonly string[]): Promise<Result<{ deleted: number }>> {
    try {
      const auth = this.require(ctx, "contacts:delete");
      return ok({ deleted: await this.contacts.bulkDelete({ tenantId: auth.tenantId }, ids) });
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async bulkTag(ctx: RequestContext, ids: readonly string[], tagId: string): Promise<Result<{ tagged: number }>> {
    try {
      const auth = this.require(ctx, "contacts:write");
      await this.contacts.bulkAddTag({ tenantId: auth.tenantId }, ids, tagId);
      return ok({ tagged: ids.length });
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async listTags(ctx: RequestContext): Promise<Result<TagRecord[]>> {
    try {
      const auth = this.require(ctx, "contacts:read");
      return ok(await this.contacts.listTags({ tenantId: auth.tenantId }));
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async createTag(ctx: RequestContext, name: string, color = "#66A0CC"): Promise<Result<TagRecord>> {
    try {
      const auth = this.require(ctx, "tags:manage");
      if (!name.trim()) throw AppError.validation("Tag name is required.");
      return ok(await this.contacts.createTag({ tenantId: auth.tenantId }, { id: crypto.randomUUID(), name: name.trim(), color }));
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async deleteTag(ctx: RequestContext, tagId: string): Promise<Result<{ deleted: true }>> {
    try {
      const auth = this.require(ctx, "tags:manage");
      await this.contacts.deleteTag({ tenantId: auth.tenantId }, tagId);
      return ok({ deleted: true });
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async setTags(ctx: RequestContext, contactId: string, tagIds: readonly string[]): Promise<Result<{ ok: true }>> {
    try {
      const auth = this.require(ctx, "contacts:write");
      await this.contacts.setContactTags({ tenantId: auth.tenantId }, contactId, tagIds);
      return ok({ ok: true });
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async listCustomFields(ctx: RequestContext): Promise<Result<CustomFieldRecord[]>> {
    try {
      const auth = this.require(ctx, "contacts:read");
      return ok(await this.contacts.listCustomFields({ tenantId: auth.tenantId }));
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async createCustomField(ctx: RequestContext, fieldName: string, fieldType = "text"): Promise<Result<CustomFieldRecord>> {
    try {
      const auth = this.require(ctx, "custom_fields:manage");
      return ok(
        await this.contacts.createCustomField(
          { tenantId: auth.tenantId },
          { id: crypto.randomUUID(), fieldName, fieldType },
        ),
      );
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async setCustomValue(ctx: RequestContext, contactId: string, fieldId: string, value: string): Promise<Result<{ ok: true }>> {
    try {
      const auth = this.require(ctx, "contacts:write");
      await this.contacts.setCustomValue({ tenantId: auth.tenantId }, contactId, fieldId, value);
      return ok({ ok: true });
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async addNote(ctx: RequestContext, contactId: string, noteText: string): Promise<Result<{ ok: true }>> {
    try {
      const auth = this.require(ctx, "contacts:write");
      if (!noteText.trim()) throw AppError.validation("Note text is required.");
      await this.contacts.addNote(
        { tenantId: auth.tenantId },
        { id: crypto.randomUUID(), contactId, userId: auth.userId, noteText: noteText.trim() },
      );
      return ok({ ok: true });
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async exportCsv(ctx: RequestContext): Promise<Result<string>> {
    try {
      const auth = this.require(ctx, "contacts:read");
      const rows = await this.contacts.list({ tenantId: auth.tenantId });
      const lines = ["phone,name,email,company,tags"];
      for (const row of rows) {
        lines.push(
          [row.phone, row.name ?? "", row.email ?? "", row.company ?? "", row.tags.map((tag) => tag.name).join("|")]
            .map(csvEscape)
            .join(","),
        );
      }
      return ok(lines.join("\n"));
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async importCsv(ctx: RequestContext, csv: string): Promise<Result<CsvImportSummary>> {
    try {
      const auth = this.require(ctx, "contacts:write");
      const lines = csv.split(/\r?\n/).filter((line) => line.trim().length > 0);
      if (lines.length === 0) throw AppError.validation("CSV is empty.");
      const start = lines[0]!.toLowerCase().includes("phone") ? 1 : 0;
      let created = 0;
      let updated = 0;
      let skipped = 0;
      const errors: string[] = [];
      for (let i = start; i < lines.length; i += 1) {
        const cols = parseCsvLine(lines[i]!);
        let phone: string | null = null;
        try {
          phone = combineCountryCodeAndPhone(undefined, cols[0] ?? "");
        } catch {
          phone = tryNormalizeE164(cols[0] ?? "");
        }
        if (!phone) {
          skipped += 1;
          errors.push(`Row ${i + 1}: invalid phone`);
          continue;
        }
        const input = { phone, name: cols[1] || null, email: cols[2] || null, company: cols[3] || null };
        const existing = await this.contacts.findByPhone({ tenantId: auth.tenantId }, phone);
        if (existing) {
          await this.contacts.update({ tenantId: auth.tenantId }, existing.id, input);
          updated += 1;
        } else {
          await this.contacts.create({ tenantId: auth.tenantId }, { ...input, id: crypto.randomUUID(), phone });
          created += 1;
        }
      }
      return ok({ created, updated, skipped, errors });
    } catch (error) {
      return err(toAppError(error));
    }
  }

  private async syncTags(tenantId: string, contactId: string, tags?: readonly string[]) {
    if (!tags) return;
    const existing = await this.contacts.listTags({ tenantId });
    const ids: string[] = [];
    for (const raw of tags) {
      const name = raw.trim();
      if (!name) continue;
      const found = existing.find((tag) => tag.name.toLowerCase() === name.toLowerCase());
      if (found) {
        ids.push(found.id);
        continue;
      }
      const created = await this.contacts.createTag(
        { tenantId },
        { id: crypto.randomUUID(), name, color: "#66A0CC" },
      );
      existing.push(created);
      ids.push(created.id);
    }
    await this.contacts.setContactTags({ tenantId }, contactId, ids);
  }

  private require(ctx: RequestContext, permission: Parameters<PermissionService["canInTenant"]>[1]) {
    if (!isAuthenticated(ctx)) throw AppError.unauthenticated();
    this.permissions.assertInTenant(ctx.user, permission, ctx.tenant.tenantId);
    return ctx.user;
  }
}

function csvEscape(value: string): string {
  if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let current = "";
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i]!;
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else if (ch === '"') quoted = false;
      else current += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      out.push(current);
      current = "";
    } else current += ch;
  }
  out.push(current);
  return out;
}

function toAppError(error: unknown): AppError {
  return error instanceof AppError ? error : AppError.database("Contacts operation failed", error);
}

function requireContactName(name: string | null | undefined): string {
  const trimmed = name?.trim() ?? "";
  if (!trimmed) throw AppError.validation("Contact name is required.");
  return trimmed;
}
