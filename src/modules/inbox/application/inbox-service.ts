import { AppError } from "../../../shared/errors";
import { err, ok, type Result } from "../../../shared/result";
import { isAuthenticated, type RequestContext } from "../../../core/context";
import type { PermissionService } from "../../../core/rbac";
import type { InboxRepository } from "../domain/repositories";
import type {
  ConversationFilter,
  ConversationRecord,
  InboxUpdates,
  MessageRecord,
  QuickReplyRecord,
} from "../domain/types";
import type { WhatsAppDispatchService } from "./whatsapp-dispatch-service";
import type { ContactsRepository } from "../../contacts/domain/repositories";

export class InboxService {
  constructor(
    private readonly inbox: InboxRepository,
    private readonly permissions: PermissionService,
    private readonly dispatch: WhatsAppDispatchService,
    private readonly contacts?: ContactsRepository,
  ) {}

  async list(ctx: RequestContext, filter: ConversationFilter = "all"): Promise<Result<ConversationRecord[]>> {
    try {
      const auth = this.require(ctx, "inbox:read");
      return ok(await this.inbox.listConversations({ tenantId: auth.tenantId }, filter, auth.userId));
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async openForContact(ctx: RequestContext, contactId: string): Promise<Result<ConversationRecord>> {
    try {
      const auth = this.require(ctx, "inbox:reply");
      if (!contactId.trim()) throw AppError.validation("Contact id is required.");
      if (this.contacts) {
        const contact = await this.contacts.get({ tenantId: auth.tenantId }, contactId);
        if (!contact) throw AppError.notFound("Contact not found");
      }
      const existing = await this.inbox.findConversationByContact({ tenantId: auth.tenantId }, contactId);
      if (existing) return ok(existing);
      const created = await this.inbox.upsertConversation(
        { tenantId: auth.tenantId },
        {
          id: crypto.randomUUID(),
          contactId,
          lastMessageText: null,
          lastMessageAt: new Date().toISOString(),
        },
      );
      return ok(created);
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async thread(ctx: RequestContext, conversationId: string): Promise<Result<{ conversation: ConversationRecord; messages: MessageRecord[]; windowOpen: boolean }>> {
    try {
      const auth = this.require(ctx, "inbox:read");
      const conversation = await this.inbox.getConversation({ tenantId: auth.tenantId }, conversationId);
      if (!conversation) throw AppError.notFound("Conversation not found");
      await this.inbox.updateConversation({ tenantId: auth.tenantId }, conversationId, { unreadCount: 0 });
      return ok({
        conversation: { ...conversation, unreadCount: 0 },
        messages: await this.inbox.listMessages({ tenantId: auth.tenantId }, conversationId),
        windowOpen: this.dispatch.isWithinWindow(conversation.lastCustomerMessageAt),
      });
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async assign(ctx: RequestContext, conversationId: string, agentId: string | null) {
    try {
      const auth = this.require(ctx, "inbox:assign");
      await this.inbox.updateConversation({ tenantId: auth.tenantId }, conversationId, { assignedAgentId: agentId });
      return ok({ assigned: true });
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async setStatus(ctx: RequestContext, conversationId: string, status: string) {
    try {
      const auth = this.require(ctx, "inbox:reply");
      await this.inbox.updateConversation({ tenantId: auth.tenantId }, conversationId, { status });
      return ok({ updated: true });
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async updates(ctx: RequestContext, since: string): Promise<Result<InboxUpdates>> {
    try {
      const auth = this.require(ctx, "inbox:read");
      const updates = await this.inbox.updatesSince({ tenantId: auth.tenantId }, since);
      return ok({ ...updates, serverTime: new Date().toISOString() });
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async listQuickReplies(ctx: RequestContext): Promise<Result<QuickReplyRecord[]>> {
    try {
      const auth = this.require(ctx, "inbox:read");
      return ok(await this.inbox.listQuickReplies({ tenantId: auth.tenantId }));
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async createQuickReply(ctx: RequestContext, title: string, body: string): Promise<Result<QuickReplyRecord>> {
    try {
      const auth = this.require(ctx, "quick_replies:manage");
      return ok(
        await this.inbox.createQuickReply(
          { tenantId: auth.tenantId },
          { id: crypto.randomUUID(), title, body },
        ),
      );
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async deleteQuickReply(ctx: RequestContext, id: string) {
    try {
      const auth = this.require(ctx, "quick_replies:manage");
      await this.inbox.deleteQuickReply({ tenantId: auth.tenantId }, id);
      return ok({ deleted: true });
    } catch (error) {
      return err(toAppError(error));
    }
  }

  private require(ctx: RequestContext, permission: Parameters<PermissionService["canInTenant"]>[1]) {
    if (!isAuthenticated(ctx)) throw AppError.unauthenticated();
    this.permissions.assertInTenant(ctx.user, permission, ctx.tenant.tenantId);
    return ctx.user;
  }
}

function toAppError(error: unknown): AppError {
  return error instanceof AppError ? error : AppError.database("Inbox operation failed", error);
}
