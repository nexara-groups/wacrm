import type { TenantContext } from "../../../core/context";
import type { DealRecord, DealWriteInput, PipelineRecord, StageRecord } from "./types";

export interface DealsRepository {
  listPipelines(tenant: TenantContext): Promise<PipelineRecord[]>;
  createPipeline(tenant: TenantContext, input: { id: string; name: string }): Promise<void>;
  createStage(
    tenant: TenantContext,
    input: { id: string; pipelineId: string; name: string; position: number; color: string },
  ): Promise<StageRecord>;
  listDeals(tenant: TenantContext, pipelineId?: string, contactId?: string): Promise<DealRecord[]>;
  getDeal(tenant: TenantContext, dealId: string): Promise<DealRecord | null>;
  createDeal(tenant: TenantContext, input: DealWriteInput & { id: string }): Promise<DealRecord>;
  updateDeal(tenant: TenantContext, dealId: string, input: Partial<DealWriteInput>): Promise<DealRecord | null>;
  deleteDeal(tenant: TenantContext, dealId: string): Promise<void>;
  pipelineValue(tenant: TenantContext): Promise<number>;
}
