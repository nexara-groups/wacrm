import type { TenantContext } from "../../../core/context";
import type { AiConfigRecord, KnowledgeDoc } from "./types";

export interface AiRepository {
  getConfig(tenant: TenantContext): Promise<AiConfigRecord>;
  saveConfig(tenant: TenantContext, config: AiConfigRecord): Promise<AiConfigRecord>;
  listDocs(tenant: TenantContext): Promise<KnowledgeDoc[]>;
  addDoc(tenant: TenantContext, doc: KnowledgeDoc): Promise<KnowledgeDoc>;
  deleteDoc(tenant: TenantContext, id: string): Promise<void>;
  logUsage(tenant: TenantContext, input: { provider: string; model: string; tokensIn: number; tokensOut: number; cost: number; latencyMs: number }): Promise<void>;
  usageSince(tenant: TenantContext, sinceIso: string): Promise<{ tokens: number; cost: number }>;
}
