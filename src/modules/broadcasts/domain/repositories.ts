import type { TenantContext } from "../../../core/context";
import type { BroadcastRecord } from "./types";

export interface BroadcastsRepository {
  list(tenant: TenantContext): Promise<BroadcastRecord[]>;
  get(tenant: TenantContext, id: string): Promise<BroadcastRecord | null>;
  create(tenant: TenantContext, record: BroadcastRecord): Promise<BroadcastRecord>;
  updateStatus(tenant: TenantContext, id: string, status: string, counts?: Partial<BroadcastRecord>): Promise<void>;
  addRecipients(tenant: TenantContext, broadcastId: string, contactIds: readonly string[]): Promise<void>;
  listPendingRecipients(tenant: TenantContext, broadcastId: string): Promise<Array<{ id: string; contactId: string; phone: string; name: string | null }>>;
  markRecipient(tenant: TenantContext, recipientId: string, status: string, wamid?: string, error?: string): Promise<void>;
  dueBroadcasts(nowIso: string): Promise<Array<{ tenantId: string; id: string }>>;
  resolveAudience(tenant: TenantContext, filter: { type: string; tagId?: string; contactIds?: readonly string[] }): Promise<ReadonlyArray<{ id: string; phone: string; name: string | null }>>;
}
