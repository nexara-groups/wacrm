import type { TenantContext } from "../../../core/context";

export interface ApiKeyRecord {
  readonly id: string;
  readonly tenantId: string;
  readonly name: string;
  readonly keyPrefix: string;
  readonly revokedAt: string | null;
}

export interface WebhookEndpointRecord {
  readonly id: string;
  readonly tenantId: string;
  readonly url: string;
  readonly events: readonly string[];
  readonly isActive: boolean;
  readonly encryptedSecret: string | null;
}

export interface PublicApiRepository {
  listKeys(tenant: TenantContext): Promise<ApiKeyRecord[]>;
  createKey(tenant: TenantContext, input: { id: string; name: string; prefix: string; hash: string; createdBy: string }): Promise<ApiKeyRecord>;
  findByHash(hash: string): Promise<{ tenantId: string; id: string } | null>;
  revokeKey(tenant: TenantContext, id: string): Promise<void>;
  listWebhooks(tenant: TenantContext): Promise<WebhookEndpointRecord[]>;
  createWebhook(tenant: TenantContext, input: { id: string; url: string; events: readonly string[]; encryptedSecret: string }): Promise<WebhookEndpointRecord>;
  listActiveWebhooks(tenant: TenantContext, eventType: string): Promise<WebhookEndpointRecord[]>;
  logDelivery(tenant: TenantContext, input: { endpointId: string; eventType: string; status: string; attempt: number; responseCode?: number; error?: string }): Promise<void>;
  listDeliveries(tenant: TenantContext): Promise<Array<{ id: string; eventType: string; status: string; createdAt: string }>>;
}
