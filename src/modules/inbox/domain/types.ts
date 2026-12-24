export type ConversationStatus = "open" | "pending" | "closed";
export type ConversationFilter = "all" | "unassigned" | "mine" | "open" | "pending" | "closed";

export interface ConversationRecord {
  readonly id: string;
  readonly tenantId: string;
  readonly contactId: string;
  readonly contactName: string | null;
  readonly contactPhone: string;
  readonly status: ConversationStatus;
  readonly assignedAgentId: string | null;
  readonly lastMessageText: string | null;
  readonly lastMessageAt: string | null;
  readonly lastCustomerMessageAt: string | null;
  readonly unreadCount: number;
  readonly updatedAt: string;
}

export interface MessageRecord {
  readonly id: string;
  readonly tenantId: string;
  readonly conversationId: string;
  readonly senderType: "customer" | "agent" | "bot";
  readonly senderId: string | null;
  readonly contentType: string;
  readonly contentText: string | null;
  readonly mediaUrl: string | null;
  readonly mediaR2Key: string | null;
  readonly templateName: string | null;
  readonly wamid: string | null;
  readonly replyToWamid: string | null;
  readonly payloadJson: string | null;
  readonly status: string;
  readonly errorCode: string | null;
  readonly errorMessage: string | null;
  readonly createdAt: string;
  readonly reactions: readonly { emoji: string; actorId: string | null }[];
}

export interface QuickReplyRecord {
  readonly id: string;
  readonly tenantId: string;
  readonly title: string;
  readonly body: string;
}

export interface InboxUpdates {
  readonly conversations: readonly ConversationRecord[];
  readonly messages: readonly MessageRecord[];
  readonly serverTime: string;
}

export interface MetaMessagingClient {
  sendText(phoneNumberId: string, accessToken: string, to: string, body: string, replyTo?: string): Promise<string>;
  sendMedia(
    phoneNumberId: string,
    accessToken: string,
    to: string,
    type: "image" | "document" | "audio" | "video",
    link: string,
    caption?: string,
  ): Promise<string>;
  sendTemplate(
    phoneNumberId: string,
    accessToken: string,
    to: string,
    name: string,
    language: string,
    components?: unknown[],
  ): Promise<string>;
  sendInteractive(phoneNumberId: string, accessToken: string, to: string, interactive: unknown): Promise<string>;
  sendReaction(phoneNumberId: string, accessToken: string, to: string, wamid: string, emoji: string): Promise<void>;
  downloadMedia(accessToken: string, mediaId: string): Promise<{ bytes: ArrayBuffer; contentType: string }>;
}
