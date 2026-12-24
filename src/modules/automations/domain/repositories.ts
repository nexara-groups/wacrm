import type { TenantContext } from "../../../core/context";
import type {
  AutomationLogRecord,
  AutomationRecord,
  AutomationStepRecord,
  FlowNodeRecord,
  FlowRecord,
} from "./types";

export interface AutomationsRepository {
  list(tenant: TenantContext): Promise<AutomationRecord[]>;
  create(tenant: TenantContext, input: { id: string; name: string; triggerType: string; configJson?: string }): Promise<AutomationRecord>;
  setActive(tenant: TenantContext, id: string, active: boolean): Promise<void>;
  addStep(tenant: TenantContext, input: { id: string; automationId: string; position: number; stepType: string; configJson?: string }): Promise<void>;
  listSteps(tenant: TenantContext, automationId: string): Promise<AutomationStepRecord[]>;
  listActiveByTrigger(tenant: TenantContext, triggerType: string): Promise<AutomationRecord[]>;
  addLog(tenant: TenantContext, input: { id: string; automationId: string; status: string; detailJson?: string }): Promise<void>;
  listLogs(tenant: TenantContext): Promise<AutomationLogRecord[]>;
  listFlows(tenant: TenantContext): Promise<FlowRecord[]>;
  createFlow(tenant: TenantContext, input: { id: string; name: string }): Promise<FlowRecord>;
  addFlowNode(tenant: TenantContext, input: { id: string; flowId: string; nodeType: string; configJson?: string }): Promise<void>;
  listFlowNodes(tenant: TenantContext, flowId: string): Promise<FlowNodeRecord[]>;
  createFlowRun(tenant: TenantContext, input: { id: string; flowId: string; contactId?: string; status: string; stateJson?: string }): Promise<void>;
  listFlowRuns(tenant: TenantContext): Promise<Array<{ id: string; flowId: string; status: string; createdAt: string }>>;
}
