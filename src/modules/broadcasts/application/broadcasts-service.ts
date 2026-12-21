import { AppError } from "../../../shared/errors";
import { err, ok, type Result } from "../../../shared/result";
import { isAuthenticated, type RequestContext } from "../../../core/context";
import type { PermissionService } from "../../../core/rbac";
import type { PlatformProvider } from "../../../core/platform";
import type { WabaConnectionRepository } from "../../whatsapp-onboarding/domain/repositories";
import type { MetaMessagingClient } from "../../inbox/domain/types";
import { timingSafeEqual } from "../../../shared/webhook-crypto";
import type { BillingService } from "../../billing/application/billing-service";
import type { BroadcastsRepository } from "../domain/repositories";
import type { BroadcastRecord, BroadcastWriteInput } from "../domain/types";

export interface TokenCrypto {
  decrypt(payload: string): Promise<string>;
}

export class BroadcastsService {
  constructor(
    private readonly broadcasts: BroadcastsRepository,
    private readonly connections: WabaConnectionRepository,
    private readonly meta: MetaMessagingClient,
    private readonly permissions: PermissionService,
    private readonly platform: PlatformProvider,
    private readonly crypto: TokenCrypto,
    private readonly billing: BillingService,
  ) {}

  async list(ctx: RequestContext): Promise<Result<BroadcastRecord[]>> {
    try {
      const auth = this.require(ctx, "broadcasts:read");
      return ok(await this.broadcasts.list({ tenantId: auth.tenantId }));
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async previewAudience(ctx: RequestContext, audience: BroadcastWriteInput["audience"]): Promise<Result<{ count: number }>> {
    try {
      const auth = this.require(ctx, "broadcasts:read");
      const contacts = await this.broadcasts.resolveAudience({ tenantId: auth.tenantId }, audience);
      return ok({ count: contacts.length });
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async create(ctx: RequestContext, input: BroadcastWriteInput): Promise<Result<BroadcastRecord>> {
    try {
      const auth = this.require(ctx, "broadcasts:manage");
      const contacts = await this.broadcasts.resolveAudience({ tenantId: auth.tenantId }, input.audience);
      const scheduled = Boolean(input.scheduledAt && new Date(input.scheduledAt).getTime() > Date.now());
      const record = await this.broadcasts.create(
        { tenantId: auth.tenantId },
        {
          id: crypto.randomUUID(),
          tenantId: auth.tenantId,
          name: input.name,
          templateName: input.templateName,
          templateLanguage: input.templateLanguage ?? "en_US",
          templateVariables: JSON.stringify(input.templateVariables ?? {}),
          audienceFilter: JSON.stringify(input.audience),
          scheduledAt: input.scheduledAt ?? null,
          status: scheduled ? "scheduled" : "queued",
          totalRecipients: contacts.length,
          sentCount: 0,
          deliveredCount: 0,
          readCount: 0,
          failedCount: 0,
        },
      );
      await this.broadcasts.addRecipients({ tenantId: auth.tenantId }, record.id, contacts.map((c) => c.id));
      if (!scheduled) await this.enqueueOrRun(auth.tenantId, record.id);
      return ok(record);
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async processBroadcast(tenantId: string, broadcastId: string): Promise<void> {
    const broadcast = await this.broadcasts.get({ tenantId }, broadcastId);
    if (!broadcast) return;
    const connection = await this.connections.findActive({ tenantId });
    if (!connection) {
      await this.broadcasts.updateStatus({ tenantId }, broadcastId, "failed");
      return;
    }
    await this.throttle(tenantId);
    const token = await this.crypto.decrypt(connection.encryptedAccessToken);
    const recipients = await this.broadcasts.listPendingRecipients({ tenantId }, broadcastId);
    let sent = broadcast.sentCount;
    let failed = broadcast.failedCount;
    const variables = broadcast.templateVariables ? (JSON.parse(broadcast.templateVariables) as Record<string, string>) : {};
    const components = Object.keys(variables).length
      ? [{ type: "body", parameters: Object.values(variables).map((text) => ({ type: "text", text })) }]
      : undefined;
    await this.broadcasts.updateStatus({ tenantId }, broadcastId, "sending");
    for (const recipient of recipients) {
      const referenceId = `${broadcastId}:${recipient.id}`;
      try {
        const rate = await this.billing.reserveForSend(tenantId, referenceId);
        try {
          const wamid = await this.meta.sendTemplate(
            connection.phoneNumberId,
            token,
            recipient.phone.replace(/^\+/, ""),
            broadcast.templateName,
            broadcast.templateLanguage,
            components,
          );
          await this.billing.capture(tenantId, rate, referenceId);
          await this.broadcasts.markRecipient({ tenantId }, recipient.id, "sent", wamid);
          sent += 1;
        } catch (error) {
          await this.billing.refund(tenantId, rate, referenceId);
          throw error;
        }
      } catch (error) {
        failed += 1;
        await this.broadcasts.markRecipient(
          { tenantId },
          recipient.id,
          "failed",
          undefined,
          error instanceof Error ? error.message : "send failed",
        );
      }
    }
    await this.broadcasts.updateStatus({ tenantId }, broadcastId, "sent", { sentCount: sent, failedCount: failed });
  }

  async processDue(): Promise<number> {
    const due = await this.broadcasts.dueBroadcasts(new Date().toISOString());
    for (const item of due) {
      await this.processBroadcast(item.tenantId, item.id);
    }
    return due.length;
  }

  verifyCronSecret(header: string | null): Result<true> {
    const secret = this.platform.getEnv("CRON_SECRET");
    if (!secret) return err(AppError.platform("CRON_SECRET is not configured"));
    const provided = header?.replace(/^Bearer\s+/i, "") ?? "";
    if (!provided || !timingSafeEqual(provided, secret)) {
      return err(AppError.unauthenticated("Invalid cron secret"));
    }
    return ok(true);
  }

  private async enqueueOrRun(tenantId: string, broadcastId: string) {
    try {
      await this.platform.queue().enqueue({ kind: "broadcast.dispatch", tenantId, broadcastId });
      const site = this.platform.getEnv("NEXT_PUBLIC_SITE_URL") ?? "";
      if (this.platform.name === "memory" || this.platform.getEnv("APP_ENV") !== "production" || site.includes("localhost")) {
        await this.processBroadcast(tenantId, broadcastId);
      }
    } catch {
      await this.processBroadcast(tenantId, broadcastId);
    }
  }

  private async throttle(tenantId: string) {
    const key = `broadcast:throttle:${tenantId}`;
    try {
      const last = await this.platform.kv().get(key);
      if (last && Date.now() - Number(last) < 200) {
        await new Promise((resolve) => setTimeout(resolve, 200));
      }
      await this.platform.kv().put(key, String(Date.now()), { ttlSeconds: 60 });
    } catch {
      // Local fallback: no KV throttle.
    }
  }

  private require(ctx: RequestContext, permission: Parameters<PermissionService["canInTenant"]>[1]) {
    if (!isAuthenticated(ctx)) throw AppError.unauthenticated();
    this.permissions.assertInTenant(ctx.user, permission, ctx.tenant.tenantId);
    return ctx.user;
  }
}

function toAppError(error: unknown): AppError {
  return error instanceof AppError ? error : AppError.database("Broadcast operation failed", error);
}
