import { describe, expect, it, vi } from "vitest";
import { PermissionService } from "../../src/core/rbac";
import { MemoryPlatformProvider } from "../../src/core/platform/providers/memory-platform-provider";
import { SqlBroadcastsRepository } from "../../src/modules/broadcasts/infrastructure/sql-broadcasts-repository";
import { BroadcastsService } from "../../src/modules/broadcasts/application/broadcasts-service";
import { SqlBillingRepository } from "../../src/modules/billing/infrastructure/sql-billing-repository";
import { BillingService } from "../../src/modules/billing/application/billing-service";
import { SqlContactsRepository } from "../../src/modules/contacts/infrastructure/sql-contacts-repository";
import { SqlWabaConnectionRepository } from "../../src/modules/whatsapp-onboarding/infrastructure/sql-waba-connection-repository";
import { createMigratedTestDb } from "../helpers/test-db";
import { createWorkerEntrypoint } from "../../src/worker/entrypoint";
import type { RequestContext } from "../../src/core/context";

function owner(): RequestContext {
  return {
    requestId: "r",
    accessToken: "t",
    user: { userId: "u1", tenantId: "tenant_1", email: "a@b.c", role: "owner" },
    tenant: { tenantId: "tenant_1" },
  };
}

describe("Broadcast cron worker", () => {
  it("calls /api/cron/broadcasts with CRON_SECRET from scheduled() and queue()", async () => {
    const fetch = vi.fn(async (request: Request) => {
      expect(new URL(request.url).pathname).toBe("/api/cron/broadcasts");
      expect(request.headers.get("authorization")).toBe("Bearer cron-secret-value");
      return new Response(JSON.stringify({ processed: 1 }), { status: 200 });
    });
    const worker = createWorkerEntrypoint({ fetch });
    const env = { CRON_SECRET: "cron-secret-value", NEXT_PUBLIC_SITE_URL: "https://wacrm.nexaragroups.com" };
    const pending: Promise<unknown>[] = [];
    await worker.scheduled({}, env, { waitUntil: (promise) => pending.push(promise) });
    await Promise.all(pending);
    expect(fetch).toHaveBeenCalledTimes(1);

    const ack = vi.fn();
    const retry = vi.fn();
    await worker.queue(
      { messages: [{ body: { kind: "broadcast.dispatch", tenantId: "tenant_1", broadcastId: "b1" }, ack, retry }] },
      env,
      { waitUntil: () => undefined },
    );
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(ack).toHaveBeenCalledTimes(1);
    expect(retry).not.toHaveBeenCalled();
  });

  it("processes a production queued broadcast when cron runs processDue", async () => {
    const { provider } = await createMigratedTestDb();
    await provider.query(`insert into tenants (id, name, slug) values ($1, $2, $3) /* no-tenant */`, ["tenant_1", "A", "a"]);
    await provider.query(`insert into tenant_wallets (tenant_id, balance) values ($1, $2)`, ["tenant_1", 20]);
    await provider.query(`insert into billing_settings (tenant_id) values ($1)`, ["tenant_1"]);
    const contacts = new SqlContactsRepository(provider);
    await contacts.create({ tenantId: "tenant_1" }, { id: "c1", phone: "+15550001111", name: "Ada" });
    const connections = new SqlWabaConnectionRepository(provider);
    await connections.upsert(
      { tenantId: "tenant_1" },
      {
        id: "conn",
        tenantId: "tenant_1",
        wabaId: "waba",
        businessId: null,
        phoneNumberId: "pn",
        displayPhoneNumber: "+1",
        verifiedName: "A",
        encryptedAccessToken: "token",
        onboardingMethod: "manual",
        status: "connected",
        tokenExpiresAt: null,
        webhookSubscribedAt: null,
      },
    );
    const platform = new MemoryPlatformProvider({
      APP_ENV: "production",
      NEXT_PUBLIC_SITE_URL: "https://wacrm.nexaragroups.com",
      CRON_SECRET: "cron-secret-value",
    });
    Object.defineProperty(platform, "name", { value: "cloudflare" });
    const sendTemplate = vi.fn(async () => "wamid.cron.1");
    const service = new BroadcastsService(
      new SqlBroadcastsRepository(provider),
      connections,
      {
        sendText: vi.fn(),
        sendMedia: vi.fn(),
        sendTemplate,
        sendInteractive: vi.fn(),
        sendReaction: vi.fn(),
        downloadMedia: vi.fn(),
      },
      new PermissionService(),
      platform,
      { decrypt: async (value) => value },
      new BillingService(new SqlBillingRepository(provider), new PermissionService(), platform),
    );

    const created = await service.create(owner(), {
      name: "Queued live",
      templateName: "hello_world",
      audience: { type: "contacts", contactIds: ["c1"] },
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    expect(created.value.status).toBe("queued");
    expect(sendTemplate).not.toHaveBeenCalled();
    expect(platform.queued).toEqual([
      expect.objectContaining({ kind: "broadcast.dispatch", broadcastId: created.value.id }),
    ]);

    const processed = await service.processDue();
    expect(processed).toBe(1);
    expect(sendTemplate).toHaveBeenCalledTimes(1);
    const recipients = await service.listRecipients(owner(), created.value.id);
    expect(recipients.ok && recipients.value[0]?.status).toBe("sent");
    const campaign = await service.get(owner(), created.value.id);
    expect(campaign.ok && ["sent", "completed"].includes(campaign.value.status)).toBe(true);
  });
});
