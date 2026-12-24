export interface ComposerMessage {
  readonly id: string;
  readonly senderType: string;
  readonly contentType: string;
  readonly contentText: string | null;
  readonly mediaUrl: string | null;
  readonly status: string;
  readonly errorCode?: string | null;
  readonly errorMessage?: string | null;
  readonly replyToWamid: string | null;
  readonly createdAt: string;
}

export interface PendingOutbound extends ComposerMessage {
  readonly conversationId: string;
  readonly status: "sending" | "failed";
}

export function beginTextSend(input: {
  conversationId: string;
  text: string;
  now?: string;
  id?: string;
}): { payload: string; nextText: ""; pending: PendingOutbound } | null {
  const payload = input.text.trim();
  if (!payload) return null;
  return {
    payload,
    nextText: "",
    pending: createPendingOutbound({
      conversationId: input.conversationId,
      contentType: "text",
      contentText: payload,
      now: input.now,
      id: input.id,
    }),
  };
}

export function createPendingOutbound(input: {
  conversationId: string;
  contentType: string;
  contentText: string;
  mediaUrl?: string | null;
  now?: string;
  id?: string;
}): PendingOutbound {
  return {
    id: input.id ?? `pending-${crypto.randomUUID()}`,
    conversationId: input.conversationId,
    senderType: "agent",
    contentType: input.contentType,
    contentText: input.contentText,
    mediaUrl: input.mediaUrl ?? null,
    status: "sending",
    errorCode: null,
    errorMessage: null,
    replyToWamid: null,
    createdAt: input.now ?? new Date().toISOString(),
  };
}

/** Restore a failed send only when the composer is still empty, so newer typing is kept. */
export function restoreFailedComposerText(currentText: string, failedText: string): string {
  return currentText.trim() ? currentText : failedText;
}

export function markPendingFailed(pending: PendingOutbound, errorMessage: string): PendingOutbound {
  return { ...pending, status: "failed", errorMessage };
}

export function reconcilePendingSuccess(
  messages: readonly ComposerMessage[],
  pending: readonly PendingOutbound[],
  pendingId: string,
  saved: ComposerMessage,
): { messages: ComposerMessage[]; pending: PendingOutbound[] } {
  const nextMessages = messages.some((message) => message.id === saved.id)
    ? [...messages]
    : [...messages, saved];
  return {
    messages: nextMessages,
    pending: pending.filter((item) => item.id !== pendingId),
  };
}

export function visibleThreadMessages(
  messages: readonly ComposerMessage[],
  pending: readonly PendingOutbound[],
  conversationId: string | null,
): ComposerMessage[] {
  if (!conversationId) return [...messages];
  const savedIds = new Set(messages.map((message) => message.id));
  const extras = pending.filter((item) => item.conversationId === conversationId && !savedIds.has(item.id));
  return [...messages, ...extras];
}
