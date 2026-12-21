import { describe, expect, it, vi } from "vitest";
import { PermissionService } from "../../src/core/rbac";
import { MemoryPlatformProvider } from "../../src/core/platform/providers/memory-platform-provider";
import { SqlBillingRepository } from "../../src/modules/billing/infrastructure/sql-billing-repository";
import { BillingService } from "../../src/modules/billing/application/billing-service";
import { SqlBroadcastsRepository } from "../../src/modules/broadcasts/infrastructure/sql-broadcasts-repository";
import { BroadcastsService } from "../../src/modules/broadcasts/application/broadcasts-service";
import { SqlAutomationsRepository } from "../../src/modules/automations/infrastructure/sql-automations-repository";
import { AutomationsService } from "../../src/modules/automations/application/automations-service";
import { SqlAiRepository } from "../../src/modules/ai-agent/infrastructure/sql-ai-repository";
import { AiAgentService } from "../../src/modules/ai-agent/application/ai-agent-service";
import { SqlPublicApiRepository } from "../../src/modules/public-api/infrastructure/sql-public-api-repository";
import { PublicApiService } from "../../src/modules/public-api/application/public-api-service";
import { SqlContactsRepository } from "../../src/modules/contacts/infrastructure/sql-contacts-repository";
import { ContactsService } from "../../src/modules/contacts/application/contacts-service";
import { SqlInboxRepository } from "../../src/modules/inbox/infrastructure/sql-inbox-repository";
import { InboxService } from "../../src/modules/inbox/application/inbox-service";
import { WhatsAppDispatchService } from "../../src/modules/inbox/application/whatsapp-dispatch-service";
import { SqlWabaConnectionRepository } from "../../src/modules/whatsapp-onboarding/infrastructure/sql-waba-connection-repository";
import { SqlDealsRepository } from "../../src/modules/deals/infrastructure/sql-deals-repository";
import { MemoryStorageProvider } from "../../src/core/storage/providers/memory-storage-provider";
import { hmacSha256Hex, sha256Hex } from "../../src/shared/webhook-crypto";
import { createMigratedTestDb } from "../helpers/test-db";
import type { RequestContext } from "../../src/core/context";
import type { MetaMessagingClient } from "../../src/modules/inbox/domain/types";

function owner(tenantId = "tenant_1"): RequestContext {
  return {
    requestId: "r1",
    accessToken: "t",
    user: { userId: "u1", tenantId, email: "a@b.c", role: "owner" },
    tenant: { tenantId },
  };
}

function fakeMessaging(fail = false): MetaMessagingClient {
  return {
    sendText: vi.fn(async () => {
      if (fail) throw new Error("meta down");
      return "wamid.out";
    }),
    sendMedia: vi.fn(async () => "wamid.media"),
    sendTemplate: vi.fn(async () => {
      if (fail) throw new Error("meta down");
      return "wamid.tpl";
    }),
    sendInteractive: vi.fn(async () => "wamid.int"),
    sendReaction: vi.fn(async () => undefined),
    downloadMedia: vi.fn(async () => ({ bytes: new Uint8Array([1]).buffer, contentType: "image/jpeg" })),
  };
}

async function seedTenant(provider: Awaited<ReturnType<typeof createMigratedTestDb>>["provider"]) {
  await provider.query(`insert into tenants (id, name, slug) values ($1, $2, $3) /* no-tenant */`, ["tenant_1", "A", "a"]);
  await provider.query(`insert into users (id, email, password_hash) values ($1, $2, $3) /* no-tenant */`, ["u1", "a@b.c", "x"]);
  await provider.query(`insert into profiles (user_id, tenant_id, display_name, role) values ($1, $2, $3, 'owner')`, ["u1", "tenant_1", "A"]);
  await provider.query(`insert into tenant_wallets (tenant_id, balance) values ($1, $2)`, ["tenant_1", 10]);
  await provider.query(`insert into billing_settings (tenant_id, default_per_message_rate) values ($1, $2)`, ["tenant_1", 1.5]);
}

describe("Milestone 3 broadcasts, wallet, automations, AI, public API", () => {
  it("fails closed when CRON_SECRET is unset and rejects a bad secret", async () => {
    const { provider } = await createMigratedTestDb();
    const unset = new BroadcastsService(
      new SqlBroadcastsRepository(provider),
      new SqlWabaConnectionRepository(provider),
      fakeMessaging(),
      new PermissionService(),
      new MemoryPlatformProvider({}),
      { decrypt: async (value) => value },
      new BillingService(new SqlBillingRepository(provider), new PermissionService(), new MemoryPlatformProvider({})),
    );
    const missing = unset.verifyCronSecret("Bearer anything");
    expect(missing.ok).toBe(false);
    if (!missing.ok) expect(missing.error.code).toBe("PLATFORM");

    const configured = new BroadcastsService(
      new SqlBroadcastsRepository(provider),
      new SqlWabaConnectionRepository(provider),
      fakeMessaging(),
      new PermissionService(),
      new MemoryPlatformProvider({ CRON_SECRET: "cron-secret-value" }),
      { decrypt: async (value) => value },
      new BillingService(new SqlBillingRepository(provider), new PermissionService(), new MemoryPlatformProvider({})),
    );
    expect(configured.verifyCronSecret("Bearer wrong-secret-xx").ok).toBe(false);
    expect(configured.verifyCronSecret("Bearer cron-secret-value").ok).toBe(true);
  });

  it("reserves, captures, and refunds wallet credits around a send", async () => {
    const { provider } = await createMigratedTestDb();
    await seedTenant(provider);
    const billing = new BillingService(new SqlBillingRepository(provider), new PermissionService(), new MemoryPlatformProvider({}));
    const rate = await billing.reserveForSend("tenant_1", "ref-1");
    expect(rate).toBe(1.5);
    let wallet = await new SqlBillingRepository(provider).getWallet({ tenantId: "tenant_1" });
    expect(wallet.balance).toBe(8.5);
    await billing.capture("tenant_1", rate, "ref-1");
    wallet = await new SqlBillingRepository(provider).getWallet({ tenantId: "tenant_1" });
    expect(wallet.reservedBalance).toBe(0);

    const rate2 = await billing.reserveForSend("tenant_1", "ref-2");
    await billing.refund("tenant_1", rate2, "ref-2");
    wallet = await new SqlBillingRepository(provider).getWallet({ tenantId: "tenant_1" });
    expect(wallet.balance).toBe(8.5);
  });

  it("refunds reserved credits when Meta send fails", async () => {
    const { provider } = await createMigratedTestDb();
    await seedTenant(provider);
    const connections = new SqlWabaConnectionRepository(provider);
    await connections.upsert(
      { tenantId: "tenant_1" },
      {
        id: "c1",
        tenantId: "tenant_1",
        wabaId: "waba_1",
        businessId: null,
        phoneNumberId: "pn_1",
        displayPhoneNumber: "+1",
        verifiedName: "A",
        encryptedAccessToken: "token",
        onboardingMethod: "manual",
        status: "connected",
        tokenExpiresAt: null,
        webhookSubscribedAt: null,
      },
    );
    const inbox = new SqlInboxRepository(provider);
    await provider.query(
      `insert into contacts (id, tenant_id, phone, name) values ($1, $2, $3, $4)`,
      ["ct1", "tenant_1", "+15551212", "Pat"],
    );
    await inbox.upsertConversation(
      { tenantId: "tenant_1" },
      {
        id: "cv1",
        contactId: "ct1",
        lastMessageText: "hi",
        lastMessageAt: new Date().toISOString(),
        lastCustomerMessageAt: new Date().toISOString(),
      },
    );
    const billing = new BillingService(new SqlBillingRepository(provider), new PermissionService(), new MemoryPlatformProvider({}));
    const dispatch = new WhatsAppDispatchService(
      inbox,
      connections,
      fakeMessaging(true),
      new PermissionService(),
      { decrypt: async (value) => value },
      new MemoryStorageProvider(),
      billing,
    );
    const result = await dispatch.sendText(owner(), "cv1", "hello");
    expect(result.ok).toBe(false);
    const wallet = await new SqlBillingRepository(provider).getWallet({ tenantId: "tenant_1" });
    expect(wallet.balance).toBe(10);
  });

  it("runs a keyword automation and records a log", async () => {
    const { provider } = await createMigratedTestDb();
    await seedTenant(provider);
    const contactsRepo = new SqlContactsRepository(provider);
    const inboxRepo = new SqlInboxRepository(provider);
    const dealsRepo = new SqlDealsRepository(provider);
    const dispatch = new WhatsAppDispatchService(
      inboxRepo,
      new SqlWabaConnectionRepository(provider),
      fakeMessaging(),
      new PermissionService(),
      { decrypt: async (value) => value },
      new MemoryStorageProvider(),
    );
    const automations = new AutomationsService(
      new SqlAutomationsRepository(provider),
      new PermissionService(),
      contactsRepo,
      dealsRepo,
      inboxRepo,
      dispatch,
    );
    await contactsRepo.create({ tenantId: "tenant_1" }, { id: "ct1", phone: "+15550001", name: "Pat" });
    await contactsRepo.createTag({ tenantId: "tenant_1" }, { id: "tag1", name: "hello", color: "#66A0CC" });
    const created = await automations.create(owner(), {
      name: "Hello tag",
      triggerType: "keyword_match",
      keyword: "hello",
      actionType: "add_tag",
      actionConfig: { tagId: "tag1" },
    });
    expect(created.ok).toBe(true);
    await automations.handleEvent("tenant_1", "keyword_match", { text: "hello there", contactId: "ct1" });
    const listed = await automations.list(owner());
    expect(listed.ok).toBe(true);
    if (listed.ok) expect(listed.value.logs.length).toBeGreaterThan(0);
  });

  it("enforces the AI spend cap before calling a provider", async () => {
    const { provider } = await createMigratedTestDb();
    await seedTenant(provider);
    const repo = new SqlAiRepository(provider);
    await repo.saveConfig(
      { tenantId: "tenant_1" },
      {
        tenantId: "tenant_1",
        provider: "openai",
        model: "gpt-4o-mini",
        systemPrompt: "Help",
        autoReplyEnabled: false,
        dailyTokenCap: 10,
        monthlyTokenCap: 100,
        dailySpendCap: 25,
      },
    );
    await repo.logUsage(
      { tenantId: "tenant_1" },
      { provider: "openai", model: "gpt-4o-mini", tokensIn: 8, tokensOut: 8, cost: 0.01, latencyMs: 10 },
    );
    const ai = new AiAgentService(repo, new PermissionService(), new MemoryPlatformProvider({}), () => ({
      complete: async () => ({ text: "nope", tokensIn: 1, tokensOut: 1 }),
    }));
    await expect(ai.complete("tenant_1", "hi")).rejects.toThrow(/cap/i);
  });

  it("authenticates nx_live_ keys and signs outbound webhook payloads", async () => {
    const { provider } = await createMigratedTestDb();
    await seedTenant(provider);
    const contacts = new ContactsService(new SqlContactsRepository(provider), new PermissionService());
    const inboxRepo = new SqlInboxRepository(provider);
    const dispatch = new WhatsAppDispatchService(
      inboxRepo,
      new SqlWabaConnectionRepository(provider),
      fakeMessaging(),
      new PermissionService(),
      { decrypt: async (value) => value },
      new MemoryStorageProvider(),
    );
    const inbox = new InboxService(inboxRepo, new PermissionService(), dispatch);
    const api = new PublicApiService(
      new SqlPublicApiRepository(provider),
      new PermissionService(),
      contacts,
      inbox,
      dispatch,
      { encrypt: async (value) => value, decrypt: async (value) => value },
    );
    const created = await api.createKey(owner(), "CI");
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    expect(created.value.key.startsWith("nx_live_")).toBe(true);
    expect(await api.authenticate(created.value.key)).toEqual({ tenantId: "tenant_1", id: expect.any(String) });
    expect(await api.authenticate("nx_live_deadbeef")).toBeNull();
    expect(await sha256Hex(created.value.key)).toHaveLength(64);

    const body = JSON.stringify({ type: "message.inbound" });
    const signature = await hmacSha256Hex("hook-secret", body);
    expect(signature).toHaveLength(64);
    expect(await hmacSha256Hex("hook-secret", body)).toBe(signature);
  });
});
