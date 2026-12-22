import { describe, expect, it, vi } from "vitest";
import { PermissionService } from "../../src/core/rbac";
import { MemoryStorageProvider } from "../../src/core/storage/providers/memory-storage-provider";
import { SqlContactsRepository } from "../../src/modules/contacts/infrastructure/sql-contacts-repository";
import { SqlInboxRepository } from "../../src/modules/inbox/infrastructure/sql-inbox-repository";
import { SqlWabaConnectionRepository } from "../../src/modules/whatsapp-onboarding/infrastructure/sql-waba-connection-repository";
import { SqlTemplatesRepository } from "../../src/modules/templates/infrastructure/sql-templates-repository";
import { TemplatesService } from "../../src/modules/templates/application/templates-service";
import { WebhookIngestionService } from "../../src/modules/inbox/application/webhook-ingestion-service";
import { WhatsAppDispatchService } from "../../src/modules/inbox/application/whatsapp-dispatch-service";
import { InboxService } from "../../src/modules/inbox/application/inbox-service";
import { DealsService } from "../../src/modules/deals/application/deals-service";
import { SqlDealsRepository } from "../../src/modules/deals/infrastructure/sql-deals-repository";
import { createMigratedTestDb } from "../helpers/test-db";
import type { RequestContext } from "../../src/core/context";
import type { MetaMessagingClient } from "../../src/modules/inbox/domain/types";
import type { MetaTemplateClient } from "../../src/modules/templates/domain/types";

function owner(tenantId = "tenant_1"): RequestContext {
  return {
    requestId: "r1",
    accessToken: "t",
    user: { userId: "u1", tenantId, email: "a@b.c", role: "owner" },
    tenant: { tenantId },
  };
}

function fakeMessaging(): MetaMessagingClient {
  return {
    sendText: vi.fn(async () => "wamid.out"),
    sendMedia: vi.fn(async () => "wamid.media"),
    sendTemplate: vi.fn(async () => "wamid.tpl"),
    sendInteractive: vi.fn(async () => "wamid.int"),
    sendReaction: vi.fn(async () => undefined),
    downloadMedia: vi.fn(async () => ({ bytes: new Uint8Array([1, 2]).buffer, contentType: "image/jpeg" })),
  };
}

describe("Inbox ingestion, 24h window, tenant isolation, deals", () => {
  it("creates a conversation from an inbound webhook and isolates tenants", async () => {
    const { provider } = await createMigratedTestDb();
    await provider.query(`insert into tenants (id, name, slug) values ($1, $2, $3) /* no-tenant */`, ["tenant_1", "A", "a"]);
    await provider.query(`insert into tenants (id, name, slug) values ($1, $2, $3) /* no-tenant */`, ["tenant_2", "B", "b"]);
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
        encryptedAccessToken: "enc:token",
        onboardingMethod: "manual",
        status: "connected",
        tokenExpiresAt: null,
        webhookSubscribedAt: null,
      },
    );

    const templates = new TemplatesService(
      new SqlTemplatesRepository(provider),
      connections,
      { listTemplates: vi.fn(), createTemplate: vi.fn(), editTemplate: vi.fn(), deleteTemplate: vi.fn(), uploadImageHeader: vi.fn() } as unknown as MetaTemplateClient,
      new PermissionService(),
      { decrypt: async (value) => value.replace("enc:", "") },
    );
    const inbox = new SqlInboxRepository(provider);
    const ingestion = new WebhookIngestionService(
      inbox,
      new SqlContactsRepository(provider),
      connections,
      templates,
      { applyRecipientStatus: async () => undefined } as never,
      fakeMessaging(),
      { decrypt: async (value) => value.replace("enc:", "") },
      new MemoryStorageProvider(),
    );

    await ingestion.ingest("tenant_1", {
      entry: [{
        changes: [{
          value: {
            contacts: [{ wa_id: "15550001111", profile: { name: "Ada" } }],
            messages: [{ id: "wamid.in", from: "15550001111", timestamp: String(Math.floor(Date.now() / 1000)), type: "text", text: { body: "Hello" } }],
          },
        }],
      }],
    });

    const tenant1 = await inbox.listConversations({ tenantId: "tenant_1" }, "all", "u1");
    const tenant2 = await inbox.listConversations({ tenantId: "tenant_2" }, "all", "u1");
    expect(tenant1).toHaveLength(1);
    expect(tenant1[0]?.lastMessageText).toBe("Hello");
    expect(tenant2).toHaveLength(0);
  });

  it("rejects non-template sends outside the 24h window", async () => {
    const { provider } = await createMigratedTestDb();
    await provider.query(`insert into tenants (id, name, slug) values ($1, $2, $3) /* no-tenant */`, ["tenant_1", "A", "a"]);
    const contacts = new SqlContactsRepository(provider);
    const contact = await contacts.create({ tenantId: "tenant_1" }, { id: "ct1", phone: "+15550001111", name: "Ada" });
    const inbox = new SqlInboxRepository(provider);
    const conversation = await inbox.upsertConversation(
      { tenantId: "tenant_1" },
      {
        id: "cv1",
        contactId: contact.id,
        lastMessageText: "old",
        lastMessageAt: "2020-01-01T00:00:00.000Z",
        lastCustomerMessageAt: "2020-01-01T00:00:00.000Z",
      },
    );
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
        encryptedAccessToken: "enc:token",
        onboardingMethod: "manual",
        status: "connected",
        tokenExpiresAt: null,
        webhookSubscribedAt: null,
      },
    );
    const dispatch = new WhatsAppDispatchService(
      inbox,
      connections,
      fakeMessaging(),
      new PermissionService(),
      { decrypt: async (value) => value.replace("enc:", "") },
      new MemoryStorageProvider(),
    );
    const result = await dispatch.sendText(owner(), conversation.id, "Hi");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("VALIDATION");
  });

  it("opens an existing conversation or creates one for a selected contact", async () => {
    const { provider } = await createMigratedTestDb();
    await provider.query(`insert into tenants (id, name, slug) values ($1, $2, $3) /* no-tenant */`, ["tenant_1", "A", "a"]);
    const contacts = new SqlContactsRepository(provider);
    const contact = await contacts.create({ tenantId: "tenant_1" }, { id: "ct1", phone: "+919640141074", name: "Priya" });
    const inboxRepo = new SqlInboxRepository(provider);
    const dispatch = new WhatsAppDispatchService(
      inboxRepo,
      new SqlWabaConnectionRepository(provider),
      fakeMessaging(),
      new PermissionService(),
      { decrypt: async (value) => value },
      new MemoryStorageProvider(),
    );
    const inbox = new InboxService(inboxRepo, new PermissionService(), dispatch, contacts);

    const created = await inbox.openForContact(owner(), contact.id);
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    expect(created.value.contactId).toBe(contact.id);

    const again = await inbox.openForContact(owner(), contact.id);
    expect(again.ok).toBe(true);
    if (again.ok) expect(again.value.id).toBe(created.value.id);

    const listed = await inbox.list(owner(), "all");
    expect(listed.ok).toBe(true);
    if (listed.ok) expect(listed.value).toHaveLength(1);
  });

  it("seeds a default pipeline and isolates deals by tenant", async () => {
    const { provider } = await createMigratedTestDb();
    await provider.query(`insert into tenants (id, name, slug) values ($1, $2, $3) /* no-tenant */`, ["tenant_1", "A", "a"]);
    await provider.query(`insert into tenants (id, name, slug) values ($1, $2, $3) /* no-tenant */`, ["tenant_2", "B", "b"]);
    const service = new DealsService(new SqlDealsRepository(provider), new PermissionService());
    const pipelines = await service.listPipelines(owner());
    expect(pipelines.ok).toBe(true);
    if (!pipelines.ok) return;
    const stage = pipelines.value[0]?.stages[0];
    expect(stage).toBeTruthy();
    const created = await service.createDeal(owner(), {
      title: "Website rebuild",
      pipelineId: pipelines.value[0]!.id,
      stageId: stage!.id,
      value: 1200,
    });
    expect(created.ok).toBe(true);
    const other = await service.listDeals(owner("tenant_2"));
    expect(other.ok).toBe(true);
    if (other.ok) expect(other.value).toHaveLength(0);
  });
});
