import type { TenantContext } from "../../../core/context";
import type { TemplateRecord } from "./types";

export interface TemplatesRepository {
  list(tenant: TenantContext, filters?: { status?: string; category?: string; language?: string }): Promise<TemplateRecord[]>;
  get(tenant: TenantContext, id: string): Promise<TemplateRecord | null>;
  upsert(tenant: TenantContext, record: TemplateRecord): Promise<TemplateRecord>;
  updateContent(tenant: TenantContext, record: TemplateRecord): Promise<TemplateRecord>;
  updateStatusByName(
    tenant: TenantContext,
    name: string,
    language: string,
    status: string,
    metaTemplateId?: string | null,
    rejectionReason?: string | null,
  ): Promise<void>;
  delete(tenant: TenantContext, id: string): Promise<void>;
}
