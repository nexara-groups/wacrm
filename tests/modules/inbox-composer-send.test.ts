import { describe, expect, it } from "vitest";
import {
  beginTextSend,
  createPendingOutbound,
  markPendingFailed,
  reconcilePendingSuccess,
  restoreFailedComposerText,
  visibleThreadMessages,
} from "../../src/modules/inbox/domain/composer-send";

describe("Inbox composer send", () => {
  it("clears the composer immediately and creates a sending bubble", () => {
    const started = beginTextSend({
      conversationId: "cv1",
      text: "  Hello there  ",
      now: "2026-12-24T09:00:00.000Z",
      id: "pending-1",
    });
    expect(started).toEqual({
      payload: "Hello there",
      nextText: "",
      pending: expect.objectContaining({
        id: "pending-1",
        conversationId: "cv1",
        contentText: "Hello there",
        status: "sending",
      }),
    });
  });

  it("ignores a second submit after the composer has already been cleared", () => {
    const first = beginTextSend({ conversationId: "cv1", text: "Hello", id: "pending-1" });
    expect(first?.nextText).toBe("");
    expect(beginTextSend({ conversationId: "cv1", text: first!.nextText })).toBeNull();
    expect(beginTextSend({ conversationId: "cv1", text: "   " })).toBeNull();
  });

  it("allows a later consecutive send after the composer is cleared", () => {
    const first = beginTextSend({ conversationId: "cv1", text: "First", id: "pending-1" });
    const second = beginTextSend({ conversationId: "cv1", text: "Second", id: "pending-2" });
    expect(first?.payload).toBe("First");
    expect(second?.payload).toBe("Second");
    expect(second?.pending.id).toBe("pending-2");
  });

  it("replaces the pending bubble with the saved server message", () => {
    const pending = createPendingOutbound({
      conversationId: "cv1",
      contentType: "text",
      contentText: "Hello",
      id: "pending-1",
    });
    const saved = {
      id: "msg_1",
      senderType: "agent",
      contentType: "text",
      contentText: "Hello",
      mediaUrl: null,
      status: "sent",
      replyToWamid: null,
      createdAt: "2026-12-24T09:00:01.000Z",
    };
    const reconciled = reconcilePendingSuccess([], [pending], pending.id, saved);
    expect(reconciled.pending).toEqual([]);
    expect(reconciled.messages).toEqual([saved]);
    expect(reconcilePendingSuccess([saved], [], pending.id, saved).messages).toEqual([saved]);
  });

  it("restores failed text only when the composer is still empty", () => {
    expect(restoreFailedComposerText("", "Hello")).toBe("Hello");
    expect(restoreFailedComposerText("Next message", "Hello")).toBe("Next message");
    const failed = markPendingFailed(
      createPendingOutbound({ conversationId: "cv1", contentType: "text", contentText: "Hello", id: "pending-1" }),
      "WhatsApp dispatch failed",
    );
    expect(failed.status).toBe("failed");
    expect(failed.errorMessage).toBe("WhatsApp dispatch failed");
  });

  it("keeps pending template and media bubbles on the active conversation only", () => {
    const pending = [
      createPendingOutbound({
        conversationId: "cv1",
        contentType: "template",
        contentText: "order_update",
        id: "pending-template",
      }),
      createPendingOutbound({
        conversationId: "cv2",
        contentType: "image",
        contentText: "photo.jpg",
        id: "pending-media",
      }),
    ];
    expect(visibleThreadMessages([], pending, "cv1").map((item) => item.id)).toEqual(["pending-template"]);
  });
});
