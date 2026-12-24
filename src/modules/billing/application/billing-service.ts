import { AppError } from "../../../shared/errors";
import { err, ok, type Result } from "../../../shared/result";
import { isAuthenticated, type RequestContext } from "../../../core/context";
import type { PermissionService } from "../../../core/rbac";
import type { PlatformProvider } from "../../../core/platform";
import { hmacSha256Hex, timingSafeEqual } from "../../../shared/webhook-crypto";
import type { BillingRepository, WalletRecord, WalletTransaction } from "../domain/repositories";

export class BillingService {
  constructor(
    private readonly billing: BillingRepository,
    private readonly permissions: PermissionService,
    private readonly platform: PlatformProvider,
  ) {}

  async isPlatformAdmin(userId: string): Promise<boolean> {
    return this.billing.isPlatformAdmin(userId);
  }

  async getWalletRecord(tenantId: string) {
    return this.billing.getWallet({ tenantId });
  }

  async getWallet(ctx: RequestContext): Promise<Result<{ wallet: WalletRecord; transactions: WalletTransaction[]; razorpayEnabled: boolean }>> {
    try {
      const auth = this.require(ctx, "billing:manage");
      return ok({
        wallet: await this.billing.getWallet({ tenantId: auth.tenantId }),
        transactions: await this.billing.listTransactions({ tenantId: auth.tenantId }),
        razorpayEnabled: Boolean(this.platform.getEnv("RAZORPAY_KEY_ID") && this.platform.getEnv("RAZORPAY_KEY_SECRET")),
      });
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async reserveForSend(tenantId: string, referenceId: string): Promise<number> {
    const wallet = await this.billing.getWallet({ tenantId });
    const reserved = await this.billing.reserve({ tenantId }, wallet.rate, referenceId);
    if (!reserved) throw AppError.validation("Insufficient prepaid credits to send this WhatsApp message.");
    return wallet.rate;
  }

  async capture(tenantId: string, amount: number, referenceId: string) {
    await this.billing.capture({ tenantId }, amount, referenceId);
  }

  async refund(tenantId: string, amount: number, referenceId: string) {
    await this.billing.refund({ tenantId }, amount, referenceId);
  }

  async createTopUp(ctx: RequestContext, amount: number): Promise<Result<{ orderId: string; mode: string }>> {
    try {
      const auth = this.require(ctx, "billing:manage");
      if (amount <= 0) throw AppError.validation("Top-up amount must be positive.");
      const orderId = crypto.randomUUID();
      const razorpay = Boolean(this.platform.getEnv("RAZORPAY_KEY_ID"));
      await this.billing.createRechargeOrder(
        { tenantId: auth.tenantId },
        { id: orderId, amount, provider: razorpay ? "razorpay" : "manual" },
      );
      return ok({ orderId, mode: razorpay ? "razorpay" : "manual" });
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async grantLocal(ctx: RequestContext, amount: number): Promise<Result<WalletRecord>> {
    try {
      const auth = this.require(ctx, "billing:manage");
      if (this.platform.getEnv("RAZORPAY_KEY_ID") && this.platform.getEnv("APP_ENV") === "production") {
        throw AppError.forbidden("Local credit grants are disabled when Razorpay is configured in production.");
      }
      return ok(await this.billing.credit({ tenantId: auth.tenantId }, amount, "recharge", "Local/dev credit grant", auth.userId));
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async handleRazorpayWebhook(rawBody: string, signature: string | null): Promise<Result<{ ok: true }>> {
    const secret = this.platform.getEnv("RAZORPAY_WEBHOOK_SECRET");
    if (!secret) return err(AppError.platform("RAZORPAY_WEBHOOK_SECRET is not configured"));
    if (!signature) return err(AppError.unauthenticated("Missing Razorpay signature"));
    const expected = await hmacSha256Hex(secret, rawBody);
    if (!timingSafeEqual(signature, expected)) return err(AppError.unauthenticated("Invalid Razorpay signature"));
    const payload = JSON.parse(rawBody) as {
      payload?: { payment?: { entity?: { notes?: { tenant_id?: string; order_id?: string }; id?: string; amount?: number } } };
    };
    const entity = payload.payload?.payment?.entity;
    const tenantId = entity?.notes?.tenant_id;
    const orderId = entity?.notes?.order_id;
    if (!tenantId || !orderId) return err(AppError.validation("Razorpay payload is missing tenant order notes."));
    const paid = await this.billing.markRechargePaid({ tenantId }, orderId, entity?.id ?? orderId);
    if (paid) {
      await this.billing.credit({ tenantId }, Number(entity?.amount ?? 0) / 100, "recharge", "Razorpay top-up");
    }
    return ok({ ok: true });
  }

  async adminOverview(ctx: RequestContext) {
    try {
      if (!isAuthenticated(ctx)) throw AppError.unauthenticated();
      if (!(await this.billing.isPlatformAdmin(ctx.user.userId))) throw AppError.forbidden("Platform admin required.");
      return ok({
        tenants: await this.billing.listTenants(),
        stats: await this.billing.systemStats(),
      });
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async adminAdjust(ctx: RequestContext, tenantId: string, amount: number, note: string) {
    try {
      if (!isAuthenticated(ctx)) throw AppError.unauthenticated();
      if (!(await this.billing.isPlatformAdmin(ctx.user.userId))) throw AppError.forbidden("Platform admin required.");
      return ok(await this.billing.credit({ tenantId }, amount, "adjustment", note, ctx.user.userId));
    } catch (error) {
      return err(toAppError(error));
    }
  }

  private require(ctx: RequestContext, permission: Parameters<PermissionService["canInTenant"]>[1]) {
    if (!isAuthenticated(ctx)) throw AppError.unauthenticated();
    this.permissions.assertInTenant(ctx.user, permission, ctx.tenant.tenantId);
    return ctx.user;
  }
}

function toAppError(error: unknown): AppError {
  return error instanceof AppError ? error : AppError.database("Billing operation failed", error);
}
