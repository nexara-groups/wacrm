import { AppError } from "../../../shared/errors";
import { err, ok, type Result } from "../../../shared/result";
import type { EventBus } from "../../../core/events";
import type { PlatformProvider } from "../../../core/platform";
import type { WabaConnectionRepository } from "../domain/repositories";
import { hmacSha256Hex, timingSafeEqual } from "../../../shared/webhook-crypto";

export class WhatsAppWebhookService {
  constructor(
    private readonly connections: WabaConnectionRepository,
    private readonly events: EventBus,
    private readonly platform: PlatformProvider,
  ) {}

  verifySubscription(mode: string | null, token: string | null, challenge: string | null): Result<string> {
    const expected = this.platform.getEnv("META_WEBHOOK_VERIFY_TOKEN");
    if (!expected) {
      return err(AppError.platform("META_WEBHOOK_VERIFY_TOKEN is not configured"));
    }
    if (mode !== "subscribe" || !token || !challenge) {
      return err(AppError.forbidden("Webhook verification failed"));
    }
    if (!timingSafeEqual(token, expected)) {
      return err(AppError.forbidden("Webhook verification failed"));
    }
    return ok(challenge);
  }

  async acceptSignedPayload(rawBody: string, signatureHeader: string | null): Promise<Result<{ accepted: true }>> {
    const secret = this.platform.getEnv("META_APP_SECRET");
    if (!secret) {
      return err(AppError.platform("META_APP_SECRET is not configured"));
    }
    if (!signatureHeader?.startsWith("sha256=")) {
      return err(AppError.unauthenticated("Invalid webhook signature"));
    }
    const expected = `sha256=${await hmacSha256Hex(secret, rawBody)}`;
    if (!timingSafeEqual(signatureHeader, expected)) {
      return err(AppError.unauthenticated("Invalid webhook signature"));
    }

    let payload: unknown;
    try {
      payload = JSON.parse(rawBody) as unknown;
    } catch {
      return err(AppError.validation("Webhook body is not valid JSON"));
    }

    const phoneNumberId = extractPhoneNumberId(payload);
    const wabaId = extractWabaId(payload);
    const route = phoneNumberId
      ? await this.connections.findTenantByPhoneNumberId(phoneNumberId)
      : wabaId
        ? await this.connections.findTenantByWabaId(wabaId)
        : null;
    if (!route) {
      return ok({ accepted: true });
    }

    const event = {
      type: "WhatsAppWebhookReceived" as const,
      occurredAt: Date.now(),
      tenantId: route.tenantId,
      phoneNumberId: route.phoneNumberId,
      payload,
    };
    await this.events.publish(event);
    try {
      await this.platform.queue().enqueue({
        kind: "whatsapp.webhook",
        tenantId: route.tenantId,
        phoneNumberId,
        payload,
      });
    } catch {
      // Queue may be unbound in local/dev; EventBus still received the event.
    }
    return ok({ accepted: true });
  }
}

function extractPhoneNumberId(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") return null;
  const entry = (payload as { entry?: Array<{ changes?: Array<{ value?: { metadata?: { phone_number_id?: string } } }> }> }).entry;
  return entry?.[0]?.changes?.[0]?.value?.metadata?.phone_number_id ?? null;
}

function extractWabaId(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") return null;
  const entry = (payload as { entry?: Array<{ id?: string }> }).entry;
  return entry?.[0]?.id ?? null;
}
