import { AppError } from "../../../shared/errors";
import { err, ok, type Result } from "../../../shared/result";
import { isAuthenticated, type RequestContext } from "../../../core/context";
import type { PermissionService } from "../../../core/rbac";
import type { StorageProvider } from "../../../core/storage";
import type { WabaConnectionRepository } from "../../whatsapp-onboarding/domain/repositories";
import type { InboxRepository } from "../domain/repositories";
import type { MessageRecord, MetaMessagingClient } from "../domain/types";
import type { BillingService } from "../../billing/application/billing-service";

export interface TokenCrypto {
  decrypt(payload: string): Promise<string>;
}

const WINDOW_MS = 24 * 60 * 60 * 1000;

export class WhatsAppDispatchService {
  constructor(
    private readonly inbox: InboxRepository,
    private readonly connections: WabaConnectionRepository,
    private readonly meta: MetaMessagingClient,
    private readonly permissions: PermissionService,
    private readonly crypto: TokenCrypto,
    private readonly storage: StorageProvider,
    private readonly billing?: BillingService,
  ) {}

  async sendText(ctx: RequestContext, conversationId: string, body: string, replyTo?: string) {
    return this.sendSession(ctx, conversationId, async (phone, token, to) => {
      const wamid = await this.meta.sendText(phone, token, to, body, replyTo);
      return { wamid, contentType: "text", contentText: body, replyToWamid: replyTo ?? null };
    });
  }

  async sendMedia(
    ctx: RequestContext,
    conversationId: string,
    file: { bytes: ArrayBuffer; contentType: string; filename: string },
  ) {
    return this.sendSession(ctx, conversationId, async (phone, token, to, tenantId) => {
      const stored = await this.storage.putObject({
        tenantId,
        prefix: "inbox-media",
        contentType: file.contentType,
        bytes: file.bytes,
        filename: file.filename,
      });
      const type = mediaType(file.contentType);
      const wamid = await this.meta.sendMedia(phone, token, to, type, stored.url);
      return {
        wamid,
        contentType: type,
        contentText: file.filename,
        mediaUrl: stored.url,
        mediaR2Key: stored.key,
      };
    });
  }

  async sendTemplate(
    ctx: RequestContext,
    conversationId: string,
    name: string,
    language: string,
    components?: unknown[],
  ) {
    try {
      const auth = this.require(ctx);
      const conversation = await this.requireConversation(auth.tenantId, conversationId);
      const connection = await this.requireConnection(auth.tenantId);
      const token = await this.crypto.decrypt(connection.encryptedAccessToken);
      const referenceId = crypto.randomUUID();
      const rate = this.billing ? await this.billing.reserveForSend(auth.tenantId, referenceId) : 0;
      try {
        const wamid = await this.meta.sendTemplate(
          connection.phoneNumberId,
          token,
          conversation.contactPhone.replace(/^\+/, ""),
          name,
          language,
          components,
        );
        if (this.billing) await this.billing.capture(auth.tenantId, rate, referenceId);
        const message = await this.persistOutbound(auth.tenantId, conversation.id, auth.userId, {
          wamid,
          contentType: "template",
          contentText: name,
          templateName: name,
        });
        return ok(message);
      } catch (error) {
        if (this.billing) await this.billing.refund(auth.tenantId, rate, referenceId);
        throw error;
      }
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async sendInteractive(ctx: RequestContext, conversationId: string, interactive: unknown) {
    return this.sendSession(ctx, conversationId, async (phone, token, to) => {
      const wamid = await this.meta.sendInteractive(phone, token, to, interactive);
      return { wamid, contentType: "interactive", contentText: "Interactive message", payloadJson: JSON.stringify(interactive) };
    });
  }

  async sendReaction(ctx: RequestContext, conversationId: string, wamid: string, emoji: string) {
    try {
      const auth = this.require(ctx);
      const conversation = await this.requireConversation(auth.tenantId, conversationId);
      this.assertWindow(conversation.lastCustomerMessageAt);
      const connection = await this.requireConnection(auth.tenantId);
      const token = await this.crypto.decrypt(connection.encryptedAccessToken);
      await this.meta.sendReaction(
        connection.phoneNumberId,
        token,
        conversation.contactPhone.replace(/^\+/, ""),
        wamid,
        emoji,
      );
      const target = await this.inbox.findMessageByWamid({ tenantId: auth.tenantId }, wamid);
      if (target) await this.inbox.addReaction({ tenantId: auth.tenantId }, target.id, emoji, auth.userId);
      return ok({ reacted: true });
    } catch (error) {
      return err(toAppError(error));
    }
  }

  isWithinWindow(lastCustomerMessageAt: string | null): boolean {
    if (!lastCustomerMessageAt) return false;
    return Date.now() - new Date(lastCustomerMessageAt).getTime() < WINDOW_MS;
  }

  private async sendSession(
    ctx: RequestContext,
    conversationId: string,
    send: (
      phoneNumberId: string,
      token: string,
      to: string,
      tenantId: string,
    ) => Promise<{
      wamid: string;
      contentType: string;
      contentText: string | null;
      mediaUrl?: string;
      mediaR2Key?: string;
      replyToWamid?: string | null;
      payloadJson?: string;
    }>,
  ): Promise<Result<MessageRecord>> {
    try {
      const auth = this.require(ctx);
      const conversation = await this.requireConversation(auth.tenantId, conversationId);
      this.assertWindow(conversation.lastCustomerMessageAt);
      const connection = await this.requireConnection(auth.tenantId);
      const token = await this.crypto.decrypt(connection.encryptedAccessToken);
      const referenceId = crypto.randomUUID();
      const rate = this.billing ? await this.billing.reserveForSend(auth.tenantId, referenceId) : 0;
      try {
        const sent = await send(
          connection.phoneNumberId,
          token,
          conversation.contactPhone.replace(/^\+/, ""),
          auth.tenantId,
        );
        if (this.billing) await this.billing.capture(auth.tenantId, rate, referenceId);
        return ok(await this.persistOutbound(auth.tenantId, conversation.id, auth.userId, sent));
      } catch (error) {
        if (this.billing) await this.billing.refund(auth.tenantId, rate, referenceId);
        throw error;
      }
    } catch (error) {
      return err(toAppError(error));
    }
  }

  private async persistOutbound(
    tenantId: string,
    conversationId: string,
    userId: string,
    sent: {
      wamid: string;
      contentType: string;
      contentText: string | null;
      mediaUrl?: string;
      mediaR2Key?: string;
      templateName?: string;
      replyToWamid?: string | null;
      payloadJson?: string;
    },
  ) {
    const now = new Date().toISOString();
    const message = await this.inbox.insertMessage(
      { tenantId },
      {
        id: crypto.randomUUID(),
        tenantId,
        conversationId,
        senderType: "agent",
        senderId: userId,
        contentType: sent.contentType,
        contentText: sent.contentText,
        mediaUrl: sent.mediaUrl ?? null,
        mediaR2Key: sent.mediaR2Key ?? null,
        templateName: sent.templateName ?? null,
        wamid: sent.wamid,
        replyToWamid: sent.replyToWamid ?? null,
        payloadJson: sent.payloadJson ?? null,
        status: "sent",
        errorCode: null,
        errorMessage: null,
      },
    );
    const conversation = await this.inbox.getConversation({ tenantId }, conversationId);
    if (conversation) {
      await this.inbox.upsertConversation(
        { tenantId },
        {
          id: conversation.id,
          contactId: conversation.contactId,
          lastMessageText: sent.contentText,
          lastMessageAt: now,
        },
      );
    }
    return message;
  }

  private assertWindow(lastCustomerMessageAt: string | null) {
    if (!this.isWithinWindow(lastCustomerMessageAt)) {
      throw AppError.validation(
        "The 24-hour WhatsApp customer service window is closed. Send an approved template instead.",
      );
    }
  }

  private require(ctx: RequestContext) {
    if (!isAuthenticated(ctx)) throw AppError.unauthenticated();
    this.permissions.assertInTenant(ctx.user, "inbox:reply", ctx.tenant.tenantId);
    return ctx.user;
  }

  private async requireConversation(tenantId: string, conversationId: string) {
    const conversation = await this.inbox.getConversation({ tenantId }, conversationId);
    if (!conversation) throw AppError.notFound("Conversation not found");
    return conversation;
  }

  private async requireConnection(tenantId: string) {
    const connection = await this.connections.findActive({ tenantId });
    if (!connection) throw AppError.notFound("WhatsApp is not connected.");
    return connection;
  }
}

function mediaType(contentType: string): "image" | "document" | "audio" | "video" {
  if (contentType.startsWith("image/")) return "image";
  if (contentType.startsWith("audio/")) return "audio";
  if (contentType.startsWith("video/")) return "video";
  return "document";
}

function toAppError(error: unknown): AppError {
  return error instanceof AppError ? error : AppError.externalService("WhatsApp dispatch failed", error);
}
