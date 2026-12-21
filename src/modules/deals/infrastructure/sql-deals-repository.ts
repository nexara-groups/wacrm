import type { TenantContext } from "../../../core/context";
import type { DatabaseProvider, Row } from "../../../core/database";
import type { DealsRepository } from "../domain/repositories";
import type { DealRecord, DealWriteInput, PipelineRecord, StageRecord } from "../domain/types";

export class SqlDealsRepository implements DealsRepository {
  constructor(private readonly db: DatabaseProvider) {}

  async listPipelines(tenant: TenantContext): Promise<PipelineRecord[]> {
    const pipelines = await this.db.query<{ id: string; tenant_id: string; name: string }>(
      `select id, tenant_id, name from pipelines where tenant_id = $1 order by created_at`,
      [tenant.tenantId],
    );
    const result: PipelineRecord[] = [];
    for (const pipeline of pipelines.rows) {
      const stages = await this.db.query<{
        id: string;
        tenant_id: string;
        pipeline_id: string;
        name: string;
        position: number;
        color: string;
      }>(
        `select id, tenant_id, pipeline_id, name, position, color from pipeline_stages
         where tenant_id = $1 and pipeline_id = $2 order by position`,
        [tenant.tenantId, pipeline.id],
      );
      result.push({
        id: pipeline.id,
        tenantId: pipeline.tenant_id,
        name: pipeline.name,
        stages: stages.rows.map(toStage),
      });
    }
    return result;
  }

  async createPipeline(tenant: TenantContext, input: { id: string; name: string }): Promise<void> {
    await this.db.query(`insert into pipelines (id, tenant_id, name) values ($1, $2, $3)`, [
      input.id,
      tenant.tenantId,
      input.name,
    ]);
  }

  async createStage(
    tenant: TenantContext,
    input: { id: string; pipelineId: string; name: string; position: number; color: string },
  ): Promise<StageRecord> {
    await this.db.query(
      `insert into pipeline_stages (id, tenant_id, pipeline_id, name, position, color) values ($1, $2, $3, $4, $5, $6)`,
      [input.id, tenant.tenantId, input.pipelineId, input.name, input.position, input.color],
    );
    return {
      id: input.id,
      tenantId: tenant.tenantId,
      pipelineId: input.pipelineId,
      name: input.name,
      position: input.position,
      color: input.color,
    };
  }

  async listDeals(tenant: TenantContext, pipelineId?: string, contactId?: string): Promise<DealRecord[]> {
    const { rows } = await this.db.query<DealRow>(
      `select * from deals
       where tenant_id = $1
         and ($2 is null or pipeline_id = $2)
         and ($3 is null or contact_id = $3)
       order by updated_at desc`,
      [tenant.tenantId, pipelineId ?? null, contactId ?? null],
    );
    return rows.map(toDeal);
  }

  async getDeal(tenant: TenantContext, dealId: string): Promise<DealRecord | null> {
    const { rows } = await this.db.query<DealRow>(
      `select * from deals where tenant_id = $1 and id = $2 limit 1`,
      [tenant.tenantId, dealId],
    );
    return rows[0] ? toDeal(rows[0]) : null;
  }

  async createDeal(tenant: TenantContext, input: DealWriteInput & { id: string }): Promise<DealRecord> {
    await this.db.query(
      `insert into deals (
         id, tenant_id, pipeline_id, stage_id, contact_id, conversation_id, title, value, currency, notes, owner_user_id, status
       ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
      [
        input.id,
        tenant.tenantId,
        input.pipelineId,
        input.stageId,
        input.contactId ?? null,
        input.conversationId ?? null,
        input.title,
        input.value ?? 0,
        input.currency ?? "USD",
        input.notes ?? null,
        input.ownerUserId ?? null,
        input.status ?? "open",
      ],
    );
    const created = await this.getDeal(tenant, input.id);
    if (!created) throw new Error("Deal insert returned no row");
    return created;
  }

  async updateDeal(tenant: TenantContext, dealId: string, input: Partial<DealWriteInput>): Promise<DealRecord | null> {
    const current = await this.getDeal(tenant, dealId);
    if (!current) return null;
    await this.db.query(
      `update deals set
         title = $3, pipeline_id = $4, stage_id = $5, contact_id = $6, conversation_id = $7,
         value = $8, currency = $9, notes = $10, owner_user_id = $11, status = $12,
         updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       where tenant_id = $1 and id = $2`,
      [
        tenant.tenantId,
        dealId,
        input.title ?? current.title,
        input.pipelineId ?? current.pipelineId,
        input.stageId ?? current.stageId,
        input.contactId === undefined ? current.contactId : input.contactId,
        input.conversationId === undefined ? current.conversationId : input.conversationId,
        input.value ?? current.value,
        input.currency ?? current.currency,
        input.notes === undefined ? current.notes : input.notes,
        input.ownerUserId === undefined ? current.ownerUserId : input.ownerUserId,
        input.status ?? current.status,
      ],
    );
    return this.getDeal(tenant, dealId);
  }

  async deleteDeal(tenant: TenantContext, dealId: string): Promise<void> {
    await this.db.query(`delete from deals where tenant_id = $1 and id = $2`, [tenant.tenantId, dealId]);
  }

  async pipelineValue(tenant: TenantContext): Promise<number> {
    const { rows } = await this.db.query<{ total: number }>(
      `select coalesce(sum(value), 0) as total from deals where tenant_id = $1 and status in ('open', 'active')`,
      [tenant.tenantId],
    );
    return Number(rows[0]?.total ?? 0);
  }
}

interface DealRow extends Row {
  id: string;
  tenant_id: string;
  pipeline_id: string;
  stage_id: string;
  contact_id: string | null;
  conversation_id: string | null;
  title: string;
  value: number;
  currency: string;
  notes: string | null;
  owner_user_id: string | null;
  status: string;
  updated_at: string;
}

function toDeal(row: DealRow): DealRecord {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    pipelineId: row.pipeline_id,
    stageId: row.stage_id,
    contactId: row.contact_id,
    conversationId: row.conversation_id,
    title: row.title,
    value: Number(row.value ?? 0),
    currency: row.currency,
    notes: row.notes,
    ownerUserId: row.owner_user_id,
    status: row.status === "active" ? "open" : row.status,
    updatedAt: row.updated_at,
  };
}

function toStage(row: {
  id: string;
  tenant_id: string;
  pipeline_id: string;
  name: string;
  position: number;
  color: string;
}): StageRecord {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    pipelineId: row.pipeline_id,
    name: row.name,
    position: Number(row.position),
    color: row.color,
  };
}
