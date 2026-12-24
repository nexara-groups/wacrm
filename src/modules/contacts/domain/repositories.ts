import type { TenantContext } from "../../../core/context";
import type {
  ContactDetail,
  ContactRecord,
  ContactWriteInput,
  CustomFieldRecord,
  TagRecord,
} from "./types";

export interface ContactListQuery {
  readonly search?: string;
  readonly tagId?: string;
}

export interface ContactsRepository {
  list(tenant: TenantContext, query?: ContactListQuery): Promise<ContactRecord[]>;
  get(tenant: TenantContext, contactId: string): Promise<ContactDetail | null>;
  findByPhone(tenant: TenantContext, phone: string): Promise<ContactRecord | null>;
  create(tenant: TenantContext, input: ContactWriteInput & { id: string; phone: string }): Promise<ContactRecord>;
  update(tenant: TenantContext, contactId: string, input: ContactWriteInput): Promise<ContactRecord | null>;
  delete(tenant: TenantContext, contactId: string): Promise<void>;
  bulkDelete(tenant: TenantContext, contactIds: readonly string[]): Promise<number>;
  listTags(tenant: TenantContext): Promise<TagRecord[]>;
  createTag(tenant: TenantContext, input: { id: string; name: string; color: string }): Promise<TagRecord>;
  deleteTag(tenant: TenantContext, tagId: string): Promise<void>;
  setContactTags(tenant: TenantContext, contactId: string, tagIds: readonly string[]): Promise<void>;
  bulkAddTag(tenant: TenantContext, contactIds: readonly string[], tagId: string): Promise<void>;
  listCustomFields(tenant: TenantContext): Promise<CustomFieldRecord[]>;
  createCustomField(
    tenant: TenantContext,
    input: { id: string; fieldName: string; fieldType: string; fieldOptions?: string | null },
  ): Promise<CustomFieldRecord>;
  setCustomValue(tenant: TenantContext, contactId: string, fieldId: string, value: string): Promise<void>;
  addNote(
    tenant: TenantContext,
    input: { id: string; contactId: string; userId: string | null; noteText: string },
  ): Promise<void>;
}
