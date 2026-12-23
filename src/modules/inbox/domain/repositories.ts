import type { TenantContext } from "../../../core/context";
import type {
  ConversationFilter,
  ConversationRecord,
  MessageRecord,
  QuickReplyRecord,
} from "./types";

export interface InboxRepository {
  listConversations(
    tenant: TenantContext,
    filter: ConversationFilter,
    userId: string,
  ): Promise<ConversationRecord[]>;
  getConversation(tenant: TenantContext, conversationId: string): Promise<ConversationRecord | null>;
  findConversationByContact(tenant: TenantContext, contactId: string): Promise<ConversationRecord | null>;
  upsertConversation(
    tenant: TenantContext,
    input: {
      id: string;
      contactId: string;
      lastMessageText: string | null;
      lastMessageAt: string;
      lastCustomerMessageAt?: string | null;
      incrementUnread?: boolean;
    },
  ): Promise<ConversationRecord>;
  updateConversation(
    tenant: TenantContext,
    conversationId: string,
    patch: { status?: string; assignedAgentId?: string | null; unreadCount?: number },
  ): Promise<void>;
  listMessages(tenant: TenantContext, conversationId: string): Promise<MessageRecord[]>;
  insertMessage(
    tenant: TenantContext,
    message: Omit<MessageRecord, "reactions" | "createdAt"> & { createdAt?: string },
  ): Promise<MessageRecord>;
  updateStatusByWamid(
    tenant: TenantContext,
    wamid: string,
    status: string,
    error?: { code?: string | null; message?: string | null },
  ): Promise<void>;
  addReaction(tenant: TenantContext, messageId: string, emoji: string, actorId: string | null): Promise<void>;
  findMessageByWamid(tenant: TenantContext, wamid: string): Promise<MessageRecord | null>;
  updatesSince(tenant: TenantContext, since: string): Promise<{ conversations: ConversationRecord[]; messages: MessageRecord[] }>;
  listQuickReplies(tenant: TenantContext): Promise<QuickReplyRecord[]>;
  createQuickReply(tenant: TenantContext, input: { id: string; title: string; body: string }): Promise<QuickReplyRecord>;
  deleteQuickReply(tenant: TenantContext, id: string): Promise<void>;
}
