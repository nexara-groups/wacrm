import type { TenantContext } from "../../../core/context";
import type { AudienceContact, AudienceFilter, BroadcastRecipientRow, BroadcastRecord } from "./types";

export interface BroadcastsRepository {
  list(tenant: TenantContext): Promise<BroadcastRecord[]>;
  get(tenant: TenantContext, id: string): Promise<BroadcastRecord | null>;
  create(tenant: TenantContext, record: BroadcastRecord): Promise<BroadcastRecord>;
  updateStatus(tenant: TenantContext, id: string, status: string, counts?: Partial<BroadcastRecord>): Promise<void>;
  addRecipients(tenant: TenantContext, broadcastId: string, contactIds: readonly string[]): Promise<void>;
  listPendingRecipients(tenant: TenantContext, broadcastId: string): Promise<Array<{ id: string; contactId: string; phone: string; name: string | null }>>;
  listRecipients(
    tenant: TenantContext,
    broadcastId: string,
    filters?: { status?: string; search?: string },
  ): Promise<BroadcastRecipientRow[]>;
  markRecipient(tenant: TenantContext, recipientId: string, status: string, wamid?: string, error?: string): Promise<void>;
  updateRecipientByWamid(
    tenant: TenantContext,
    wamid: string,
    status: string,
    error?: string | null,
  ): Promise<string | null>;
  refreshCounts(tenant: TenantContext, broadcastId: string): Promise<void>;
  resetFailedRecipients(tenant: TenantContext, broadcastId: string): Promise<number>;
  dueBroadcasts(nowIso: string): Promise<Array<{ tenantId: string; id: string }>>;
  claimDueBroadcast(tenant: TenantContext, broadcastId: string): Promise<boolean>;
  resolveAudience(tenant: TenantContext, filter: AudienceFilter): Promise<AudienceContact[]>;
}
