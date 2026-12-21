import { AppError } from "../../../shared/errors";
import { err, ok, type Result } from "../../../shared/result";
import { isAuthenticated, type RequestContext } from "../../../core/context";
import type { PermissionService } from "../../../core/rbac";
import type { DashboardKpis, DashboardRepository } from "../domain/repositories";

export class DashboardService {
  constructor(
    private readonly dashboard: DashboardRepository,
    private readonly permissions: PermissionService,
  ) {}

  async getKpis(ctx: RequestContext): Promise<Result<DashboardKpis>> {
    try {
      if (!isAuthenticated(ctx)) throw AppError.unauthenticated();
      this.permissions.assertInTenant(ctx.user, "inbox:read", ctx.tenant.tenantId);
      return ok(await this.dashboard.kpis({ tenantId: ctx.tenant.tenantId }));
    } catch (error) {
      return err(error instanceof AppError ? error : AppError.database("Dashboard query failed", error));
    }
  }
}
