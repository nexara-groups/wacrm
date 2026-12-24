import { describe, expect, it, vi } from "vitest";
import { createServices } from "../../src/core/container";
import { MemoryPlatformProvider } from "../../src/core/platform/providers/memory-platform-provider";
import { MemoryStorageProvider } from "../../src/core/storage/providers/memory-storage-provider";
import { SqlInboxRepository } from "../../src/modules/inbox/infrastructure/sql-inbox-repository";
import { SqlBroadcastsRepository } from "../../src/modules/broadcasts/infrastructure/sql-broadcasts-repository";
import { SqlContactsRepository } from "../../src/modules/contacts/infrastructure/sql-contacts-repository";
import { SqlWabaConnectionRepository } from "../../src/modules/whatsapp-onboarding/infrastructure/sql-waba-connection-repository";
import { formatMetaStatusError, webhookHasInboundMessages } from "../../src/modules/inbox/domain/meta-status-error";
import { createMigratedTestDb } from "../helpers/test-db";
import type { InboundMessageReceived } from "../../src/core/events/events";

describe("Meta status webhooks", () => {
  it("formats Meta error payloads into a readable failure reason", () => {
    expect(
      formatMetaStatusError({
        code: 131047,
        title: "Re-engagement message",
        message: "Message failed to send because more than 24 hours have passed",
        error_data: { details: "Please use a template" },
      }).message,
    ).toBe("131047: Re-engagement message — Message failed to send because more than 24 hours have passed — Please use a template");
    expect(formatMetaStatusError({ code: 131042, title: "Business eligibility payment issue" }).message).toBe(
      "131042: Business eligibility payment issue",
    );
  });

  it("detects inbound messages separately from status-only receipts", () => {
    expect(webhookHasInboundMessages({ entry: [{ changes: [{ value: { statuses: [{ id: "wamid.1", status: "delivered" }] } }] }] })).toBe(false);
    expect(webhookHasInboundMessages({ entry: [{ changes: [{ value: { messages: [{ id: "wamid.in" }] } }] }] })).toBe(true);
  });

  it("persists failure details on messages and broadcast recipients, and skips InboundMessageReceived for statuses", async () => {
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
    const conversation = await inbox.upsertConversation(
      { tenantId: "tenant_1" },
      {
        id: "cv1",
        contactId: "c1",
        lastMessageText: "Earlier hello",
        lastMessageAt: new Date().toISOString(),
        lastCustomerMessageAt: new Date().toISOString(),
      },
    );
    await inbox.insertMessage(
      { tenantId: "tenant_1" },
      {
        id: "m1",
        tenantId: "tenant_1",
        conversationId: conversation.id,
        senderType: "agent",
        senderId: "u1",
        contentType: "template",
        contentText: "hello_world",
        mediaUrl: null,
        mediaR2Key: null,
        templateName: "hello_world",
        wamid: "wamid.broadcast.1",
        replyToWamid: null,
        payloadJson: null,
        status: "sent",
        errorCode: null,
        errorMessage: null,
      },
    );
    const broadcasts = new SqlBroadcastsRepository(provider);
    await broadcasts.create(
      { tenantId: "tenant_1" },
      {
        id: "b1",
        tenantId: "tenant_1",
        name: "Launch",
        templateName: "hello_world",
        templateLanguage: "en_US",
        templateVariables: null,
        audienceFilter: null,
        scheduledAt: null,
        status: "sent",
        totalRecipients: 1,
        sentCount: 1,
        deliveredCount: 0,
        readCount: 0,
        failedCount: 0,
      },
    );
    await broadcasts.addRecipients({ tenantId: "tenant_1" }, "b1", ["c1"]);
    const pending = await broadcasts.listPendingRecipients({ tenantId: "tenant_1" }, "b1");
    await broadcasts.markRecipient({ tenantId: "tenant_1" }, pending[0]!.id, "sent", "wamid.broadcast.1");

    const platform = new MemoryPlatformProvider({
      APP_ENV: "test",
      AUTH_SECRET: "test-auth-secret-that-is-long-enough",
      ENCRYPTION_KEY: "0000000000000000000000000000000000000000000000000000000000000000",
      META_APP_SECRET: "test-meta-app-secret",
    });
    const services = createServices(
      {
        APP_ENV: "test",
        AUTH_SECRET: "test-auth-secret-that-is-long-enough",
        ENCRYPTION_KEY: "0000000000000000000000000000000000000000000000000000000000000000",
        META_APP_SECRET: "test-meta-app-secret",
      },
      {
        database: provider,
        platform,
        storage: new MemoryStorageProvider(),
        metaMessaging: {
          sendText: vi.fn(),
          sendMedia: vi.fn(),
          sendTemplate: vi.fn(),
          sendInteractive: vi.fn(),
          sendReaction: vi.fn(),
          downloadMedia: vi.fn(),
        },
      },
    );

    const inbound: InboundMessageReceived[] = [];
    services.events.subscribe<InboundMessageReceived>("InboundMessageReceived", (event) => {
      inbound.push(event);
    });

    await services.events.publish({
      type: "WhatsAppWebhookReceived",
      occurredAt: Date.now(),
      tenantId: "tenant_1",
      phoneNumberId: "pn_1",
      payload: {
        entry: [{
          changes: [{
            value: {
              statuses: [{
                id: "wamid.broadcast.1",
                status: "failed",
                errors: [{
                  code: 131047,
                  title: "Re-engagement message",
                  message: "Message failed to send because more than 24 hours have passed",
                }],
              }],
            },
          }],
        }],
      },
    });

    expect(inbound).toHaveLength(0);
    const stored = await inbox.findMessageByWamid({ tenantId: "tenant_1" }, "wamid.broadcast.1");
    expect(stored?.status).toBe("failed");
    expect(stored?.errorCode).toBe("131047");
    expect(stored?.errorMessage).toMatch(/131047: Re-engagement message/);
    const recipients = await broadcasts.listRecipients({ tenantId: "tenant_1" }, "b1");
    expect(recipients[0]?.status).toBe("failed");
    expect(recipients[0]?.errorMessage).toMatch(/131047: Re-engagement message/);
    const campaign = await broadcasts.get({ tenantId: "tenant_1" }, "b1");
    expect(campaign?.failedCount).toBe(1);
    expect(campaign?.status).toBe("completed_with_errors");

    await services.events.publish({
      type: "WhatsAppWebhookReceived",
      occurredAt: Date.now(),
      tenantId: "tenant_1",
      phoneNumberId: "pn_1",
      payload: {
        entry: [{
          changes: [{
            value: {
              contacts: [{ wa_id: "15550001111", profile: { name: "Ada" } }],
              messages: [{ id: "wamid.in.2", from: "15550001111", timestamp: String(Math.floor(Date.now() / 1000)), type: "text", text: { body: "Need help" } }],
            },
          }],
        }],
      },
    });
    expect(inbound).toHaveLength(1);
    expect(inbound[0]?.text).toBe("Need help");
  });
});
