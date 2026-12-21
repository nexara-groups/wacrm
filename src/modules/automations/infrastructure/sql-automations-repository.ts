import type { TenantContext } from "../../../core/context";
import type { DatabaseProvider, Row } from "../../../core/database";
import type { AutomationsRepository } from "../domain/repositories";
import type { AutomationLogRecord, AutomationRecord, AutomationStepRecord, FlowNodeRecord, FlowRecord } from "../domain/types";

export class SqlAutomationsRepository implements AutomationsRepository {
  constructor(private readonly db: DatabaseProvider) {}

  async list(tenant: TenantContext): Promise<AutomationRecord[]> {
    const { rows } = await this.db.query<AutoRow>(
      `select id, tenant_id, name, trigger_type, is_active, config_json from automations where tenant_id = $1 order by created_at desc`,
      [tenant.tenantId],
    );
    return rows.map(toAuto);
  }

  async create(tenant: TenantContext, input: { id: string; name: string; triggerType: string; configJson?: string }): Promise<AutomationRecord> {
    await this.db.query(
      `insert into automations (id, tenant_id, name, trigger_type, is_active, config_json) values ($1, $2, $3, $4, 1, $5)`,
      [input.id, tenant.tenantId, input.name, input.triggerType, input.configJson ?? null],
    );
    return { id: input.id, tenantId: tenant.tenantId, name: input.name, triggerType: input.triggerType, isActive: true, configJson: input.configJson ?? null };
  }

  async setActive(tenant: TenantContext, id: string, active: boolean): Promise<void> {
    await this.db.query(`update automations set is_active = $3, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') where tenant_id = $1 and id = $2`, [
      tenant.tenantId,
      id,
      active ? 1 : 0,
    ]);
  }

  async addStep(tenant: TenantContext, input: { id: string; automationId: string; position: number; stepType: string; configJson?: string }): Promise<void> {
    await this.db.query(
      `insert into automation_steps (id, tenant_id, automation_id, position, step_type, config_json) values ($1, $2, $3, $4, $5, $6)`,
      [input.id, tenant.tenantId, input.automationId, input.position, input.stepType, input.configJson ?? null],
    );
  }

  async listSteps(tenant: TenantContext, automationId: string): Promise<AutomationStepRecord[]> {
    const { rows } = await this.db.query<{ id: string; automation_id: string; position: number; step_type: string; config_json: string | null }>(
      `select id, automation_id, position, step_type, config_json from automation_steps where tenant_id = $1 and automation_id = $2 order by position`,
      [tenant.tenantId, automationId],
    );
    return rows.map((row) => ({
      id: row.id,
      automationId: row.automation_id,
      position: Number(row.position),
      stepType: row.step_type,
      configJson: row.config_json,
    }));
  }

  async listActiveByTrigger(tenant: TenantContext, triggerType: string): Promise<AutomationRecord[]> {
    const { rows } = await this.db.query<AutoRow>(
      `select id, tenant_id, name, trigger_type, is_active, config_json from automations where tenant_id = $1 and trigger_type = $2 and is_active = 1`,
      [tenant.tenantId, triggerType],
    );
    return rows.map(toAuto);
  }

  async addLog(tenant: TenantContext, input: { id: string; automationId: string; status: string; detailJson?: string }): Promise<void> {
    await this.db.query(
      `insert into automation_logs (id, tenant_id, automation_id, status, detail_json) values ($1, $2, $3, $4, $5)`,
      [input.id, tenant.tenantId, input.automationId, input.status, input.detailJson ?? null],
    );
  }

  async listLogs(tenant: TenantContext): Promise<AutomationLogRecord[]> {
    const { rows } = await this.db.query<{ id: string; automation_id: string; status: string; detail_json: string | null; created_at: string }>(
      `select id, automation_id, status, detail_json, created_at from automation_logs where tenant_id = $1 order by created_at desc limit 100`,
      [tenant.tenantId],
    );
    return rows.map((row) => ({
      id: row.id,
      automationId: row.automation_id,
      status: row.status,
      detailJson: row.detail_json,
      createdAt: row.created_at,
    }));
  }

  async listFlows(tenant: TenantContext): Promise<FlowRecord[]> {
    const { rows } = await this.db.query<{ id: string; tenant_id: string; name: string; status: string }>(
      `select id, tenant_id, name, status from flows where tenant_id = $1 order by created_at desc`,
      [tenant.tenantId],
    );
    return rows.map((row) => ({ id: row.id, tenantId: row.tenant_id, name: row.name, status: row.status }));
  }

  async createFlow(tenant: TenantContext, input: { id: string; name: string }): Promise<FlowRecord> {
    await this.db.query(`insert into flows (id, tenant_id, name, status) values ($1, $2, $3, 'active')`, [
      input.id,
      tenant.tenantId,
      input.name,
    ]);
    return { id: input.id, tenantId: tenant.tenantId, name: input.name, status: "active" };
  }

  async addFlowNode(tenant: TenantContext, input: { id: string; flowId: string; nodeType: string; configJson?: string }): Promise<void> {
    await this.db.query(
      `insert into flow_nodes (id, tenant_id, flow_id, node_type, config_json) values ($1, $2, $3, $4, $5)`,
      [input.id, tenant.tenantId, input.flowId, input.nodeType, input.configJson ?? null],
    );
  }

  async listFlowNodes(tenant: TenantContext, flowId: string): Promise<FlowNodeRecord[]> {
    const { rows } = await this.db.query<{ id: string; flow_id: string; node_type: string; config_json: string | null }>(
      `select id, flow_id, node_type, config_json from flow_nodes where tenant_id = $1 and flow_id = $2 order by created_at`,
      [tenant.tenantId, flowId],
    );
    return rows.map((row) => ({ id: row.id, flowId: row.flow_id, nodeType: row.node_type, configJson: row.config_json }));
  }

  async createFlowRun(tenant: TenantContext, input: { id: string; flowId: string; contactId?: string; status: string; stateJson?: string }): Promise<void> {
    await this.db.query(
      `insert into flow_runs (id, tenant_id, flow_id, contact_id, status, state_json) values ($1, $2, $3, $4, $5, $6)`,
      [input.id, tenant.tenantId, input.flowId, input.contactId ?? null, input.status, input.stateJson ?? null],
    );
  }

  async listFlowRuns(tenant: TenantContext) {
    const { rows } = await this.db.query<{ id: string; flow_id: string; status: string; created_at: string }>(
      `select id, flow_id, status, created_at from flow_runs where tenant_id = $1 order by created_at desc limit 100`,
      [tenant.tenantId],
    );
    return rows.map((row) => ({ id: row.id, flowId: row.flow_id, status: row.status, createdAt: row.created_at }));
  }
}

interface AutoRow extends Row {
  id: string;
  tenant_id: string;
  name: string;
  trigger_type: string;
  is_active: number;
  config_json: string | null;
}

function toAuto(row: AutoRow): AutomationRecord {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    name: row.name,
    triggerType: row.trigger_type,
    isActive: Number(row.is_active) === 1,
    configJson: row.config_json,
  };
}
