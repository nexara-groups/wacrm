import type { StorageProvider } from "../../../core/storage";
import type { ContactsRepository } from "../../contacts/domain/repositories";
import { tryNormalizeE164 } from "../../contacts/domain/phone";
import type { TemplatesService } from "../../templates/application/templates-service";
import type { WabaConnectionRepository } from "../../whatsapp-onboarding/domain/repositories";
import type { InboxRepository } from "../domain/repositories";
import { composeRejectionReason } from "../../templates/domain/rejection-reason";
import type { BroadcastsService } from "../../broadcasts/application/broadcasts-service";
import type { MetaMessagingClient } from "../domain/types";
import { formatMetaStatusError } from "../domain/meta-status-error";

export interface TokenCrypto {
  decrypt(payload: string): Promise<string>;
}

interface WebhookPayload {
  entry?: Array<{
    id?: string;
    changes?: Array<{
      field?: string;
      value?: {
        metadata?: { phone_number_id?: string };
        contacts?: Array<{ wa_id?: string; profile?: { name?: string } }>;
        messages?: Array<Record<string, unknown>>;
        statuses?: Array<{
          id?: string;
          status?: string;
          errors?: Array<{
            code?: number | string;
            message?: string;
            title?: string;
            error_data?: { details?: string };
          }>;
        }>;
        event?: string;
        message_template_name?: string;
        message_template_language?: string;
        message_template_id?: string;
        reason?: string | null;
        rejected_reason?: string | null;
        rejection_info?: { reason?: string | null; recommendation?: string | null };
      };
    }>;
  }>;
}

export class WebhookIngestionService {
  constructor(
    private readonly inbox: InboxRepository,
    private readonly contacts: ContactsRepository,
    private readonly connections: WabaConnectionRepository,
    private readonly templates: TemplatesService,
    private readonly broadcasts: BroadcastsService,
    private readonly meta: MetaMessagingClient,
    private readonly crypto: TokenCrypto,
    private readonly storage: StorageProvider,
  ) {}

  async ingest(tenantId: string, payload: unknown): Promise<void> {
    const data = payload as WebhookPayload;
    for (const entry of data.entry ?? []) {
      for (const change of entry.changes ?? []) {
        if (change.field === "message_template_status_update" && change.value?.message_template_name) {
          await this.templates.applyStatusUpdate(
            tenantId,
            change.value.message_template_name,
            change.value.message_template_language ?? "en_US",
            change.value.event ?? "PENDING",
            change.value.message_template_id,
            composeRejectionReason(
              change.value.reason ?? change.value.rejected_reason,
              change.value.rejection_info?.reason,
            ),
          );
          continue;
        }
        const value = change.value;
        if (!value) continue;
        for (const status of value.statuses ?? []) {
          if (status.id && status.status) {
            const failure = formatMetaStatusError(status.errors?.[0]);
            await this.inbox.updateStatusByWamid({ tenantId }, status.id, status.status, failure);
            await this.broadcasts.applyRecipientStatus(tenantId, status.id, status.status, failure.message);
          }
        }
        for (const message of value.messages ?? []) {
          await this.ingestMessage(tenantId, value.contacts?.[0], message);
        }
      }
    }
  }

  private async ingestMessage(
    tenantId: string,
    contactInfo: { wa_id?: string; profile?: { name?: string } } | undefined,
    message: Record<string, unknown>,
  ) {
    const from = String(message.from ?? contactInfo?.wa_id ?? "");
    const phone = tryNormalizeE164(from);
    if (!phone) return;
    let contact = await this.contacts.findByPhone({ tenantId }, phone);
    if (!contact) {
      contact = await this.contacts.create(
        { tenantId },
        {
          id: crypto.randomUUID(),
          phone,
          name: contactInfo?.profile?.name ?? null,
        },
      );
    }
    const type = String(message.type ?? "text");
    const wamid = typeof message.id === "string" ? message.id : null;
    const timestamp = typeof message.timestamp === "string"
      ? new Date(Number(message.timestamp) * 1000).toISOString()
      : new Date().toISOString();

    if (type === "reaction") {
      const reaction = message.reaction as { message_id?: string; emoji?: string } | undefined;
      if (reaction?.message_id && reaction.emoji) {
        const target = await this.inbox.findMessageByWamid({ tenantId }, reaction.message_id);
        if (target) await this.inbox.addReaction({ tenantId }, target.id, reaction.emoji, phone);
      }
      return;
    }

    const conversation = await this.inbox.upsertConversation(
      { tenantId },
      {
        id: crypto.randomUUID(),
        contactId: contact.id,
        lastMessageText: previewText(type, message),
        lastMessageAt: timestamp,
        lastCustomerMessageAt: timestamp,
        incrementUnread: true,
      },
    );

    let mediaUrl: string | null = null;
    let mediaR2Key: string | null = null;
    const media = message[type] as { id?: string; caption?: string } | undefined;
    if (media?.id && ["image", "audio", "video", "document", "sticker"].includes(type)) {
      const connection = await this.connections.findActive({ tenantId });
      if (connection) {
        try {
          const token = await this.crypto.decrypt(connection.encryptedAccessToken);
          const downloaded = await this.meta.downloadMedia(token, media.id);
          const stored = await this.storage.putObject({
            tenantId,
            prefix: "inbox-media",
            contentType: downloaded.contentType,
            bytes: downloaded.bytes,
          });
          mediaUrl = stored.url;
          mediaR2Key = stored.key;
        } catch {
          // Keep the message even if media download fails.
        }
      }
    }

    const context = message.context as { id?: string } | undefined;
    await this.inbox.insertMessage(
      { tenantId },
      {
        id: crypto.randomUUID(),
        tenantId,
        conversationId: conversation.id,
        senderType: "customer",
        senderId: contact.id,
        contentType: type,
        contentText: previewText(type, message),
        mediaUrl,
        mediaR2Key,
        templateName: null,
        wamid,
        replyToWamid: context?.id ?? null,
        payloadJson: JSON.stringify(message),
        status: "delivered",
        errorCode: null,
        errorMessage: null,
        createdAt: timestamp,
      },
    );
  }
}

function previewText(type: string, message: Record<string, unknown>): string {
  if (type === "text") return String((message.text as { body?: string } | undefined)?.body ?? "");
  if (type === "interactive") {
    const interactive = message.interactive as {
      button_reply?: { title?: string };
      list_reply?: { title?: string };
    } | undefined;
    return interactive?.button_reply?.title ?? interactive?.list_reply?.title ?? "Interactive reply";
  }
  const media = message[type] as { caption?: string } | undefined;
  return media?.caption ?? type;
}
