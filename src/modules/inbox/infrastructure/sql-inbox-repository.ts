import type { TenantContext } from "../../../core/context";
import type { DatabaseProvider, Row } from "../../../core/database";
import type { InboxRepository } from "../domain/repositories";
import type {
  ConversationFilter,
  ConversationRecord,
  ConversationStatus,
  MessageRecord,
  QuickReplyRecord,
} from "../domain/types";

interface ConversationRow extends Row {
  id: string;
  tenant_id: string;
  contact_id: string;
  contact_name: string | null;
  contact_phone: string;
  status: string;
  assigned_agent_id: string | null;
  last_message_text: string | null;
  last_message_at: string | null;
  last_customer_message_at: string | null;
  unread_count: number;
  updated_at: string;
}

interface MessageRow extends Row {
  id: string;
  tenant_id: string;
  conversation_id: string;
  sender_type: string;
  sender_id: string | null;
  content_type: string;
  content_text: string | null;
  media_url: string | null;
  media_r2_key: string | null;
  template_name: string | null;
  wamid: string | null;
  reply_to_wamid: string | null;
  payload_json: string | null;
  status: string;
  error_code?: string | null;
  error_message?: string | null;
  created_at: string;
}

export class SqlInboxRepository implements InboxRepository {
  constructor(private readonly db: DatabaseProvider) {}

  async listConversations(
    tenant: TenantContext,
    filter: ConversationFilter,
    userId: string,
  ): Promise<ConversationRecord[]> {
    const { rows } = await this.db.query<ConversationRow>(
      `select c.*, ct.name as contact_name, ct.phone as contact_phone
       from conversations c
       join contacts ct on ct.id = c.contact_id and ct.tenant_id = c.tenant_id
       where c.tenant_id = $1
         and ($2 = 'all' or ($2 = 'unassigned' and c.assigned_agent_id is null)
           or ($2 = 'mine' and c.assigned_agent_id = $3)
           or c.status = $2)
       order by ifnull(c.last_message_at, c.updated_at) desc`,
      [tenant.tenantId, filter, userId],
    );
    return rows.map(toConversation);
  }

  async getConversation(tenant: TenantContext, conversationId: string): Promise<ConversationRecord | null> {
    const { rows } = await this.db.query<ConversationRow>(
      `select c.*, ct.name as contact_name, ct.phone as contact_phone
       from conversations c
       join contacts ct on ct.id = c.contact_id and ct.tenant_id = c.tenant_id
       where c.tenant_id = $1 and c.id = $2 limit 1`,
      [tenant.tenantId, conversationId],
    );
    return rows[0] ? toConversation(rows[0]) : null;
  }

  async findConversationByContact(tenant: TenantContext, contactId: string): Promise<ConversationRecord | null> {
    const { rows } = await this.db.query<ConversationRow>(
      `select c.*, ct.name as contact_name, ct.phone as contact_phone
       from conversations c
       join contacts ct on ct.id = c.contact_id and ct.tenant_id = c.tenant_id
       where c.tenant_id = $1 and c.contact_id = $2 limit 1`,
      [tenant.tenantId, contactId],
    );
    return rows[0] ? toConversation(rows[0]) : null;
  }

  async upsertConversation(
    tenant: TenantContext,
    input: {
      id: string;
      contactId: string;
      lastMessageText: string | null;
      lastMessageAt: string;
      lastCustomerMessageAt?: string | null;
      incrementUnread?: boolean;
    },
  ): Promise<ConversationRecord> {
    const existing = await this.findConversationByContact(tenant, input.contactId);
    if (!existing) {
      await this.db.query(
        `insert into conversations (
           id, tenant_id, contact_id, status, last_message_text, last_message_at, last_customer_message_at, unread_count
         ) values ($1, $2, $3, 'open', $4, $5, $6, $7)`,
        [
          input.id,
          tenant.tenantId,
          input.contactId,
          input.lastMessageText,
          input.lastMessageAt,
          input.lastCustomerMessageAt ?? null,
          input.incrementUnread ? 1 : 0,
        ],
      );
    } else {
      await this.db.query(
        `update conversations set
           last_message_text = $3,
           last_message_at = $4,
           last_customer_message_at = coalesce($5, last_customer_message_at),
           unread_count = unread_count + $6,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
         where tenant_id = $1 and id = $2`,
        [
          tenant.tenantId,
          existing.id,
          input.lastMessageText,
          input.lastMessageAt,
          input.lastCustomerMessageAt ?? null,
          input.incrementUnread ? 1 : 0,
        ],
      );
    }
    const saved = await this.findConversationByContact(tenant, input.contactId);
    if (!saved) throw new Error("Conversation upsert returned no row");
    return saved;
  }

  async updateConversation(
    tenant: TenantContext,
    conversationId: string,
    patch: { status?: string; assignedAgentId?: string | null; unreadCount?: number },
  ): Promise<void> {
    await this.db.query(
      `update conversations set
         status = coalesce($3, status),
         assigned_agent_id = case when $4 = 1 then $5 else assigned_agent_id end,
         unread_count = coalesce($6, unread_count),
         updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       where tenant_id = $1 and id = $2`,
      [
        tenant.tenantId,
        conversationId,
        patch.status ?? null,
        patch.assignedAgentId !== undefined ? 1 : 0,
        patch.assignedAgentId ?? null,
        patch.unreadCount ?? null,
      ],
    );
  }

  async listMessages(tenant: TenantContext, conversationId: string): Promise<MessageRecord[]> {
    const { rows } = await this.db.query<MessageRow>(
      `select * from messages where tenant_id = $1 and conversation_id = $2 order by created_at asc`,
      [tenant.tenantId, conversationId],
    );
    const messages: MessageRecord[] = [];
    for (const row of rows) {
      messages.push(await this.withReactions(tenant, row));
    }
    return messages;
  }

  async insertMessage(
    tenant: TenantContext,
    message: Omit<MessageRecord, "reactions" | "createdAt"> & { createdAt?: string },
  ): Promise<MessageRecord> {
    await this.db.query(
      `insert into messages (
         id, tenant_id, conversation_id, sender_type, sender_id, content_type, content_text, media_url, media_r2_key,
         template_name, wamid, reply_to_wamid, payload_json, status, created_at
       ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, coalesce($15, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')))`,
      [
        message.id,
        tenant.tenantId,
        message.conversationId,
        message.senderType,
        message.senderId,
        message.contentType,
        message.contentText,
        message.mediaUrl,
        message.mediaR2Key,
        message.templateName,
        message.wamid,
        message.replyToWamid,
        message.payloadJson,
        message.status,
        message.createdAt ?? null,
      ],
    );
    const saved = await this.db.query<MessageRow>(
      `select * from messages where tenant_id = $1 and id = $2 limit 1`,
      [tenant.tenantId, message.id],
    );
    if (!saved.rows[0]) throw new Error("Message insert returned no row");
    return this.withReactions(tenant, saved.rows[0]);
  }

  async updateStatusByWamid(
    tenant: TenantContext,
    wamid: string,
    status: string,
    error?: { code?: string | null; message?: string | null },
  ): Promise<void> {
    try {
      await this.db.query(
        `update messages set
           status = $3,
           error_code = case when $3 = 'failed' then $4 else error_code end,
           error_message = case when $3 = 'failed' then $5 else error_message end
         where tenant_id = $1 and wamid = $2
           and (
             $3 = 'failed'
             or case status when 'read' then 3 when 'delivered' then 2 when 'sent' then 1 else 0 end
               <= case $3 when 'read' then 3 when 'delivered' then 2 when 'sent' then 1 else 0 end
           )`,
        [tenant.tenantId, wamid, status, error?.code ?? null, error?.message ?? null],
      );
    } catch (cause) {
      if (!isMissingMessageErrorColumn(cause)) throw cause;
      await this.db.query(`update messages set status = $3 where tenant_id = $1 and wamid = $2`, [
        tenant.tenantId,
        wamid,
        status,
      ]);
    }
  }

  async addReaction(tenant: TenantContext, messageId: string, emoji: string, actorId: string | null): Promise<void> {
    await this.db.query(
      `insert into message_reactions (id, tenant_id, message_id, actor_id, emoji) values ($1, $2, $3, $4, $5)`,
      [crypto.randomUUID(), tenant.tenantId, messageId, actorId, emoji],
    );
  }

  async findMessageByWamid(tenant: TenantContext, wamid: string): Promise<MessageRecord | null> {
    const { rows } = await this.db.query<MessageRow>(
      `select * from messages where tenant_id = $1 and wamid = $2 limit 1`,
      [tenant.tenantId, wamid],
    );
    return rows[0] ? this.withReactions(tenant, rows[0]) : null;
  }

  async updatesSince(
    tenant: TenantContext,
    since: string,
  ): Promise<{ conversations: ConversationRecord[]; messages: MessageRecord[] }> {
    const conversations = await this.db.query<ConversationRow>(
      `select c.*, ct.name as contact_name, ct.phone as contact_phone
       from conversations c
       join contacts ct on ct.id = c.contact_id and ct.tenant_id = c.tenant_id
       where c.tenant_id = $1 and c.updated_at > $2
       order by c.updated_at asc`,
      [tenant.tenantId, since],
    );
    const messages = await this.db.query<MessageRow>(
      `select * from messages where tenant_id = $1 and created_at > $2 order by created_at asc`,
      [tenant.tenantId, since],
    );
    const mapped: MessageRecord[] = [];
    for (const row of messages.rows) mapped.push(await this.withReactions(tenant, row));
    return { conversations: conversations.rows.map(toConversation), messages: mapped };
  }

  async listQuickReplies(tenant: TenantContext): Promise<QuickReplyRecord[]> {
    const { rows } = await this.db.query<{ id: string; tenant_id: string; title: string; body: string }>(
      `select id, tenant_id, title, body from quick_replies where tenant_id = $1 order by title`,
      [tenant.tenantId],
    );
    return rows.map((row) => ({ id: row.id, tenantId: row.tenant_id, title: row.title, body: row.body }));
  }

  async createQuickReply(
    tenant: TenantContext,
    input: { id: string; title: string; body: string },
  ): Promise<QuickReplyRecord> {
    await this.db.query(`insert into quick_replies (id, tenant_id, title, body) values ($1, $2, $3, $4)`, [
      input.id,
      tenant.tenantId,
      input.title,
      input.body,
    ]);
    return { id: input.id, tenantId: tenant.tenantId, title: input.title, body: input.body };
  }

  async deleteQuickReply(tenant: TenantContext, id: string): Promise<void> {
    await this.db.query(`delete from quick_replies where tenant_id = $1 and id = $2`, [tenant.tenantId, id]);
  }

  private async withReactions(tenant: TenantContext, row: MessageRow): Promise<MessageRecord> {
    const reactions = await this.db.query<{ emoji: string; actor_id: string | null }>(
      `select emoji, actor_id from message_reactions where tenant_id = $1 and message_id = $2`,
      [tenant.tenantId, row.id],
    );
    return {
      id: row.id,
      tenantId: row.tenant_id,
      conversationId: row.conversation_id,
      senderType: row.sender_type as MessageRecord["senderType"],
      senderId: row.sender_id,
      contentType: row.content_type,
      contentText: row.content_text,
      mediaUrl: row.media_url,
      mediaR2Key: row.media_r2_key,
      templateName: row.template_name,
      wamid: row.wamid,
      replyToWamid: row.reply_to_wamid,
      payloadJson: row.payload_json,
      status: row.status,
      errorCode: row.error_code ?? null,
      errorMessage: row.error_message ?? null,
      createdAt: row.created_at,
      reactions: reactions.rows.map((item) => ({ emoji: item.emoji, actorId: item.actor_id })),
    };
  }
}

function isMissingMessageErrorColumn(error: unknown): boolean {
  const parts: string[] = [];
  let current: unknown = error;
  for (let depth = 0; depth < 5 && current; depth += 1) {
    if (current instanceof Error) {
      parts.push(current.message);
      current = current.cause;
      continue;
    }
    parts.push(String(current));
    break;
  }
  const text = parts.join(" ");
  return /(error_code|error_message)/i.test(text) && /(no such column|no column named)/i.test(text);
}

function toConversation(row: ConversationRow): ConversationRecord {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    contactId: row.contact_id,
    contactName: row.contact_name,
    contactPhone: row.contact_phone,
    status: row.status as ConversationStatus,
    assignedAgentId: row.assigned_agent_id,
    lastMessageText: row.last_message_text,
    lastMessageAt: row.last_message_at,
    lastCustomerMessageAt: row.last_customer_message_at,
    unreadCount: Number(row.unread_count ?? 0),
    updatedAt: row.updated_at,
  };
}
