import { AppError } from "../../../shared/errors";
import { err, ok, type Result } from "../../../shared/result";
import { isAuthenticated, type RequestContext } from "../../../core/context";
import type { PermissionService } from "../../../core/rbac";
import type { DealsRepository } from "../domain/repositories";
import type { DealRecord, DealWriteInput, PipelineRecord } from "../domain/types";

const DEFAULT_STAGES = [
  { name: "New", color: "#66A0CC" },
  { name: "Qualified", color: "#2C3F5E" },
  { name: "Proposal", color: "#3d6f99" },
  { name: "Won", color: "#1f7a4d" },
  { name: "Lost", color: "#b42318" },
];

export class DealsService {
  constructor(
    private readonly deals: DealsRepository,
    private readonly permissions: PermissionService,
  ) {}

  async listPipelines(ctx: RequestContext): Promise<Result<PipelineRecord[]>> {
    try {
      const auth = this.require(ctx, "pipelines:read");
      await this.ensureDefaultPipeline(auth.tenantId);
      return ok(await this.deals.listPipelines({ tenantId: auth.tenantId }));
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async createPipeline(ctx: RequestContext, name: string): Promise<Result<PipelineRecord[]>> {
    try {
      const auth = this.require(ctx, "pipelines:manage");
      await this.deals.createPipeline({ tenantId: auth.tenantId }, { id: crypto.randomUUID(), name });
      return this.listPipelines(ctx);
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async listDeals(ctx: RequestContext, pipelineId?: string, contactId?: string): Promise<Result<DealRecord[]>> {
    try {
      const auth = this.require(ctx, "deals:read");
      await this.ensureDefaultPipeline(auth.tenantId);
      return ok(await this.deals.listDeals({ tenantId: auth.tenantId }, pipelineId, contactId));
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async createDeal(ctx: RequestContext, input: DealWriteInput): Promise<Result<DealRecord>> {
    try {
      const auth = this.require(ctx, "deals:write");
      if (!input.title.trim()) throw AppError.validation("Deal title is required.");
      return ok(
        await this.deals.createDeal(
          { tenantId: auth.tenantId },
          { ...input, id: crypto.randomUUID(), ownerUserId: input.ownerUserId ?? auth.userId, status: input.status ?? "open" },
        ),
      );
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async updateDeal(ctx: RequestContext, dealId: string, input: Partial<DealWriteInput>): Promise<Result<DealRecord>> {
    try {
      const auth = this.require(ctx, "deals:write");
      const updated = await this.deals.updateDeal({ tenantId: auth.tenantId }, dealId, input);
      if (!updated) throw AppError.notFound("Deal not found");
      return ok(updated);
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async moveDeal(ctx: RequestContext, dealId: string, stageId: string): Promise<Result<DealRecord>> {
    return this.updateDeal(ctx, dealId, { stageId });
  }

  async deleteDeal(ctx: RequestContext, dealId: string) {
    try {
      const auth = this.require(ctx, "deals:write");
      await this.deals.deleteDeal({ tenantId: auth.tenantId }, dealId);
      return ok({ deleted: true });
    } catch (error) {
      return err(toAppError(error));
    }
  }

  private async ensureDefaultPipeline(tenantId: string) {
    const existing = await this.deals.listPipelines({ tenantId });
    if (existing.length > 0) return;
    const pipelineId = crypto.randomUUID();
    await this.deals.createPipeline({ tenantId }, { id: pipelineId, name: "Sales" });
    for (const [index, stage] of DEFAULT_STAGES.entries()) {
      await this.deals.createStage(
        { tenantId },
        { id: crypto.randomUUID(), pipelineId, name: stage.name, position: index, color: stage.color },
      );
    }
  }

  private require(ctx: RequestContext, permission: Parameters<PermissionService["canInTenant"]>[1]) {
    if (!isAuthenticated(ctx)) throw AppError.unauthenticated();
    this.permissions.assertInTenant(ctx.user, permission, ctx.tenant.tenantId);
    return ctx.user;
  }
}

function toAppError(error: unknown): AppError {
  return error instanceof AppError ? error : AppError.database("Deals operation failed", error);
}
