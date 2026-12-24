import { AppError } from "../../../shared/errors";
import { err, ok, type Result } from "../../../shared/result";
import { isAuthenticated, type RequestContext } from "../../../core/context";
import type { PermissionService } from "../../../core/rbac";
import type { ContactsRepository } from "../../contacts/domain/repositories";
import type { DealsRepository } from "../../deals/domain/repositories";
import type { InboxRepository } from "../../inbox/domain/repositories";
import type { WhatsAppDispatchService } from "../../inbox/application/whatsapp-dispatch-service";
import type { PublicApiService } from "../../public-api/application/public-api-service";
import type { AutomationsRepository } from "../domain/repositories";
import type { AutomationRecord, FlowRecord } from "../domain/types";

export class AutomationsService {
  constructor(
    private readonly automations: AutomationsRepository,
    private readonly permissions: PermissionService,
    private readonly contacts: ContactsRepository,
    private readonly deals: DealsRepository,
    private readonly inbox: InboxRepository,
    private readonly dispatch: WhatsAppDispatchService,
    private readonly publicApi?: PublicApiService,
  ) {}

  async list(ctx: RequestContext) {
    try {
      const auth = this.require(ctx, "automations:read");
      return ok({
        automations: await this.automations.list({ tenantId: auth.tenantId }),
        logs: await this.automations.listLogs({ tenantId: auth.tenantId }),
        flows: await this.automations.listFlows({ tenantId: auth.tenantId }),
        runs: await this.automations.listFlowRuns({ tenantId: auth.tenantId }),
      });
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async create(ctx: RequestContext, input: { name: string; triggerType: string; keyword?: string; actionType: string; actionConfig?: Record<string, string> }) {
    try {
      const auth = this.require(ctx, "automations:manage");
      const created = await this.automations.create(
        { tenantId: auth.tenantId },
        { id: crypto.randomUUID(), name: input.name, triggerType: input.triggerType, configJson: JSON.stringify({ keyword: input.keyword ?? "" }) },
      );
      await this.automations.addStep(
        { tenantId: auth.tenantId },
        { id: crypto.randomUUID(), automationId: created.id, position: 0, stepType: input.actionType, configJson: JSON.stringify(input.actionConfig ?? {}) },
      );
      return ok(created);
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async createFlow(ctx: RequestContext, name: string, nodes: Array<{ nodeType: string; config?: Record<string, string> }>): Promise<Result<FlowRecord>> {
    try {
      const auth = this.require(ctx, "flows:manage");
      const flow = await this.automations.createFlow({ tenantId: auth.tenantId }, { id: crypto.randomUUID(), name });
      for (const node of nodes) {
        await this.automations.addFlowNode(
          { tenantId: auth.tenantId },
          { id: crypto.randomUUID(), flowId: flow.id, nodeType: node.nodeType, configJson: JSON.stringify(node.config ?? {}) },
        );
      }
      return ok(flow);
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async handleEvent(tenantId: string, triggerType: string, payload: Record<string, unknown>): Promise<void> {
    const rules = await this.automations.listActiveByTrigger({ tenantId }, triggerType);
    for (const rule of rules) {
      if (triggerType === "keyword_match") {
        const keyword = rule.configJson ? (JSON.parse(rule.configJson) as { keyword?: string }).keyword : "";
        const text = String(payload.text ?? "");
        if (keyword && !text.toLowerCase().includes(keyword.toLowerCase())) continue;
      }
      await this.runRule(tenantId, rule, payload);
    }
    if (triggerType === "inbound_message") {
      const flows = await this.automations.listFlows({ tenantId });
      for (const flow of flows.filter((item) => item.status === "active")) {
        await this.runFlow(tenantId, flow.id, payload);
      }
    }
  }

  private async runRule(tenantId: string, rule: AutomationRecord, payload: Record<string, unknown>) {
    const steps = await this.automations.listSteps({ tenantId }, rule.id);
    try {
      for (const step of steps) {
        await this.runAction(tenantId, step.stepType, step.configJson ? JSON.parse(step.configJson) as Record<string, string> : {}, payload);
      }
      await this.automations.addLog({ tenantId }, { id: crypto.randomUUID(), automationId: rule.id, status: "success", detailJson: JSON.stringify(payload) });
    } catch (error) {
      await this.automations.addLog(
        { tenantId },
        {
          id: crypto.randomUUID(),
          automationId: rule.id,
          status: "failed",
          detailJson: JSON.stringify({ error: error instanceof Error ? error.message : "failed" }),
        },
      );
    }
  }

  private async runFlow(tenantId: string, flowId: string, payload: Record<string, unknown>) {
    const nodes = await this.automations.listFlowNodes({ tenantId }, flowId);
    let status = "success";
    for (const node of nodes) {
      const config = node.configJson ? JSON.parse(node.configJson) as Record<string, string> : {};
      if (node.nodeType === "condition") {
        const text = String(payload.text ?? "");
        if (config.keyword && !text.toLowerCase().includes(config.keyword.toLowerCase())) {
          status = "skipped";
          break;
        }
      }
      if (node.nodeType === "action") {
        await this.runAction(tenantId, config.actionType ?? "send_text", config, payload);
      }
    }
    await this.automations.createFlowRun(
      { tenantId },
      { id: crypto.randomUUID(), flowId, contactId: typeof payload.contactId === "string" ? payload.contactId : undefined, status, stateJson: JSON.stringify(payload) },
    );
  }

  private async runAction(tenantId: string, actionType: string, config: Record<string, string>, payload: Record<string, unknown>) {
    const contactId = String(payload.contactId ?? "");
    if (actionType === "add_tag" && contactId && config.tagId) {
      await this.contacts.bulkAddTag({ tenantId }, [contactId], config.tagId);
    }
    if (actionType === "assign_agent" && payload.conversationId && config.agentId) {
      await this.inbox.updateConversation({ tenantId }, String(payload.conversationId), { assignedAgentId: config.agentId });
    }
    if (actionType === "create_deal" && config.title) {
      const pipelines = await this.deals.listPipelines({ tenantId });
      const pipeline = pipelines[0];
      const stage = pipeline?.stages[0];
      if (pipeline && stage) {
        await this.deals.createDeal(
          { tenantId },
          { id: crypto.randomUUID(), title: config.title, pipelineId: pipeline.id, stageId: stage.id, contactId: contactId || null },
        );
      }
    }
    if (actionType === "move_deal" && payload.dealId && config.stageId) {
      await this.deals.updateDeal({ tenantId }, String(payload.dealId), { stageId: config.stageId });
    }
    if ((actionType === "send_text" || actionType === "send_template") && payload.conversationId) {
      const fakeCtx = {
        requestId: "automation",
        accessToken: "automation",
        user: { userId: "automation", tenantId, email: "automation@nexara.local", role: "admin" as const },
        tenant: { tenantId },
      };
      if (actionType === "send_text") {
        await this.dispatch.sendText(fakeCtx, String(payload.conversationId), config.text ?? "Thanks for your message.");
      } else {
        await this.dispatch.sendTemplate(fakeCtx, String(payload.conversationId), config.templateName ?? "", config.language ?? "en_US");
      }
    }
    if (actionType === "outbound_webhook") {
      await this.publicApi?.deliverEvent(tenantId, "automation.triggered", payload);
    }
  }

  private require(ctx: RequestContext, permission: Parameters<PermissionService["canInTenant"]>[1]) {
    if (!isAuthenticated(ctx)) throw AppError.unauthenticated();
    this.permissions.assertInTenant(ctx.user, permission, ctx.tenant.tenantId);
    return ctx.user;
  }
}

function toAppError(error: unknown): AppError {
  return error instanceof AppError ? error : AppError.database("Automation operation failed", error);
}
