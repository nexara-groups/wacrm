import { describe, expect, it, vi } from "vitest";
import { PermissionService } from "../../src/core/rbac";
import { MemoryPlatformProvider } from "../../src/core/platform/providers/memory-platform-provider";
import { MemoryStorageProvider } from "../../src/core/storage/providers/memory-storage-provider";
import { SqlBroadcastsRepository } from "../../src/modules/broadcasts/infrastructure/sql-broadcasts-repository";
import { BroadcastsService } from "../../src/modules/broadcasts/application/broadcasts-service";
import { SqlBillingRepository } from "../../src/modules/billing/infrastructure/sql-billing-repository";
import { BillingService } from "../../src/modules/billing/application/billing-service";
import { SqlContactsRepository } from "../../src/modules/contacts/infrastructure/sql-contacts-repository";
import { SqlWabaConnectionRepository } from "../../src/modules/whatsapp-onboarding/infrastructure/sql-waba-connection-repository";
import { SqlInboxRepository } from "../../src/modules/inbox/infrastructure/sql-inbox-repository";
import { SqlTemplatesRepository } from "../../src/modules/templates/infrastructure/sql-templates-repository";
import { TemplatesService } from "../../src/modules/templates/application/templates-service";
import { WebhookIngestionService } from "../../src/modules/inbox/application/webhook-ingestion-service";
import { createMigratedTestDb } from "../helpers/test-db";
import type { RequestContext } from "../../src/core/context";

function owner(): RequestContext {
  return {
    requestId: "r",
    accessToken: "t",
    user: { userId: "u1", tenantId: "tenant_1", email: "a@b.c", role: "owner" },
    tenant: { tenantId: "tenant_1" },
  };
}

async function seed() {
  const { provider } = await createMigratedTestDb();
  await provider.query(`insert into tenants (id, name, slug) values ($1, $2, $3) /* no-tenant */`, ["tenant_1", "A", "a"]);
  await provider.query(`insert into tenant_wallets (tenant_id, balance) values ($1, $2)`, ["tenant_1", 20]);
  await provider.query(`insert into billing_settings (tenant_id) values ($1)`, ["tenant_1"]);
  const contacts = new SqlContactsRepository(provider);
  const ada = await contacts.create({ tenantId: "tenant_1" }, { id: "c1", phone: "+15550001111", name: "Ada" });
  const bob = await contacts.create({ tenantId: "tenant_1" }, { id: "c2", phone: "+15550002222", name: "Bob" });
  await provider.query(`update contacts set opted_out = 1 where tenant_id = $1 and id = $2`, ["tenant_1", bob.id]);
  await contacts.create({ tenantId: "tenant_1" }, { id: "c3", phone: "+15550003333", name: "Cara" });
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
  const billing = new BillingService(new SqlBillingRepository(provider), new PermissionService(), new MemoryPlatformProvider({ APP_ENV: "test" }));
  const sendTemplate = vi.fn(async () => "wamid.broadcast.1");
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
    new MemoryPlatformProvider({ APP_ENV: "test" }),
    { decrypt: async (value) => value },
    billing,
  );
  return { provider, service, sendTemplate, ada };
}

describe("Broadcasts audience, recipients, and webhook status", () => {
  it("previews named recipients and excludes opted-out contacts", async () => {
    const { service } = await seed();
    const preview = await service.previewAudience(owner(), { type: "all" });
    expect(preview.ok).toBe(true);
    if (!preview.ok) return;
    expect(preview.value.recipients.map((item) => item.name).sort()).toEqual(["Ada", "Cara"]);
    expect(preview.value.excluded[0]?.reason).toMatch(/Opted out/);
    expect(preview.value.estimatedCost).toBe(3);
  });

  it("lists per-recipient rows after launch and applies webhook delivery updates", async () => {
    const { provider, service } = await seed();
    const created = await service.create(owner(), {
      name: "Launch",
      templateName: "hello_world",
      audience: { type: "contacts", contactIds: ["c1"] },
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    const recipients = await service.listRecipients(owner(), created.value.id);
    expect(recipients.ok).toBe(true);
    if (!recipients.ok) return;
    expect(recipients.value[0]?.name).toBe("Ada");
    expect(recipients.value[0]?.status).toBe("sent");

    const templates = new TemplatesService(
      new SqlTemplatesRepository(provider),
      new SqlWabaConnectionRepository(provider),
      { listTemplates: vi.fn(), createTemplate: vi.fn(), editTemplate: vi.fn(), deleteTemplate: vi.fn(), uploadImageHeader: vi.fn() },
      new PermissionService(),
      { decrypt: async (value) => value },
    );
    const ingestion = new WebhookIngestionService(
      new SqlInboxRepository(provider),
      new SqlContactsRepository(provider),
      new SqlWabaConnectionRepository(provider),
      templates,
      service,
      {
        sendText: vi.fn(),
        sendMedia: vi.fn(),
        sendTemplate: vi.fn(),
        sendInteractive: vi.fn(),
        sendReaction: vi.fn(),
        downloadMedia: vi.fn(),
      },
      { decrypt: async (value) => value },
      new MemoryStorageProvider(),
    );
    await ingestion.ingest("tenant_1", {
      entry: [{ changes: [{ value: { statuses: [{ id: "wamid.broadcast.1", status: "delivered" }] } }] }],
    });
    const delivered = await service.listRecipients(owner(), created.value.id);
    expect(delivered.ok && delivered.value[0]?.status).toBe("delivered");
    await ingestion.ingest("tenant_1", {
      entry: [{
        changes: [{
          value: {
            statuses: [{
              id: "wamid.broadcast.1",
              status: "failed",
              errors: [{ message: "131026 Message undeliverable" }],
            }],
          },
        }],
      }],
    });
    const failed = await service.listRecipients(owner(), created.value.id);
    expect(failed.ok && failed.value[0]?.status).toBe("failed");
    expect(failed.ok && failed.value[0]?.errorMessage).toMatch(/undeliverable/);
    const campaign = await service.get(owner(), created.value.id);
    expect(campaign.ok && campaign.value.failedCount).toBe(1);
    expect(campaign.ok && campaign.value.status).toBe("completed_with_errors");
  });

  it("does not regress a read recipient back to delivered", async () => {
    const { service } = await seed();
    const created = await service.create(owner(), {
      name: "Launch",
      templateName: "hello_world",
      audience: { type: "contacts", contactIds: ["c1"] },
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    await service.applyRecipientStatus("tenant_1", "wamid.broadcast.1", "read");
    await service.applyRecipientStatus("tenant_1", "wamid.broadcast.1", "delivered");
    const recipients = await service.listRecipients(owner(), created.value.id);
    expect(recipients.ok && recipients.value[0]?.status).toBe("read");
    const campaign = await service.get(owner(), created.value.id);
    expect(campaign.ok && campaign.value.readCount).toBe(1);
    expect(campaign.ok && campaign.value.status).toBe("completed");
  });
});
