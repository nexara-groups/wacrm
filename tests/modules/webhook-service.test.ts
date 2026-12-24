import { describe, expect, it } from "vitest";
import { MemoryPlatformProvider } from "../../src/core/platform/providers/memory-platform-provider";
import { InMemoryEventBus } from "../../src/infrastructure/events/in-memory-event-bus";
import { hmacSha256Hex } from "../../src/shared/webhook-crypto";
import { WhatsAppWebhookService } from "../../src/modules/whatsapp-onboarding/application/webhook-service";
import { SqlWabaConnectionRepository } from "../../src/modules/whatsapp-onboarding/infrastructure/sql-waba-connection-repository";
import { createMigratedTestDb } from "../helpers/test-db";

describe("WhatsApp webhook fail-closed checks", () => {
  it("returns 503-equivalent platform errors when verify token is unset", async () => {
    const { provider } = await createMigratedTestDb();
    const service = new WhatsAppWebhookService(
      new SqlWabaConnectionRepository(provider),
      new InMemoryEventBus(),
      new MemoryPlatformProvider({}),
    );
    const result = service.verifySubscription("subscribe", "token", "challenge");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("PLATFORM");
  });

  it("accepts a matching verify token with constant-time compare", async () => {
    const { provider } = await createMigratedTestDb();
    const service = new WhatsAppWebhookService(
      new SqlWabaConnectionRepository(provider),
      new InMemoryEventBus(),
      new MemoryPlatformProvider({ META_WEBHOOK_VERIFY_TOKEN: "test-verify-token" }),
    );
    const result = service.verifySubscription("subscribe", "test-verify-token", "abc123");
    expect(result).toEqual({ ok: true, value: "abc123" });
  });

  it("fails closed when META_APP_SECRET is unset", async () => {
    const { provider } = await createMigratedTestDb();
    const service = new WhatsAppWebhookService(
      new SqlWabaConnectionRepository(provider),
      new InMemoryEventBus(),
      new MemoryPlatformProvider({}),
    );
    const result = await service.acceptSignedPayload("{}", "sha256=deadbeef");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("PLATFORM");
  });

  it("rejects an invalid HMAC signature", async () => {
    const { provider } = await createMigratedTestDb();
    const service = new WhatsAppWebhookService(
      new SqlWabaConnectionRepository(provider),
      new InMemoryEventBus(),
      new MemoryPlatformProvider({ META_APP_SECRET: "test-meta-app-secret" }),
    );
    const result = await service.acceptSignedPayload("{}", "sha256=00");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("UNAUTHENTICATED");
  });

  it("routes a signed payload by phone_number_id", async () => {
    const { provider } = await createMigratedTestDb();
    await provider.query(`insert into tenants (id, name, slug) values ($1, $2, $3) /* no-tenant */`, [
      "tenant_1",
      "Nexara",
      "nexara",
    ]);
    const repo = new SqlWabaConnectionRepository(provider);
    await repo.upsert(
      { tenantId: "tenant_1" },
      {
        id: "conn_1",
        tenantId: "tenant_1",
        wabaId: "waba_1",
        businessId: null,
        phoneNumberId: "pn_1",
        displayPhoneNumber: "+1",
        verifiedName: "Nexara",
        encryptedAccessToken: "enc",
        onboardingMethod: "manual",
        status: "connected",
        tokenExpiresAt: null,
        webhookSubscribedAt: null,
      },
    );

    const events = new InMemoryEventBus();
    const received: unknown[] = [];
    events.subscribe("WhatsAppWebhookReceived", (event) => {
      received.push(event);
    });
    const platform = new MemoryPlatformProvider({ META_APP_SECRET: "test-meta-app-secret" });
    const service = new WhatsAppWebhookService(repo, events, platform);
    const body = JSON.stringify({
      entry: [{ changes: [{ value: { metadata: { phone_number_id: "pn_1" } } }] }],
    });
    const signature = `sha256=${await hmacSha256Hex("test-meta-app-secret", body)}`;
    const result = await service.acceptSignedPayload(body, signature);
    expect(result.ok).toBe(true);
    expect(received).toHaveLength(1);
    expect(platform.queued).toHaveLength(1);
  });
});
