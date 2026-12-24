import { AppError } from "../../../shared/errors";
import type { MetaMessagingClient } from "../domain/types";

const BASE = "https://graph.facebook.com/v21.0";

export class MetaMessagingHttpClient implements MetaMessagingClient {
  async sendText(phoneNumberId: string, accessToken: string, to: string, body: string, replyTo?: string) {
    return this.send(phoneNumberId, accessToken, {
      messaging_product: "whatsapp",
      to,
      type: "text",
      text: { body },
      ...(replyTo ? { context: { message_id: replyTo } } : {}),
    });
  }

  async sendMedia(
    phoneNumberId: string,
    accessToken: string,
    to: string,
    type: "image" | "document" | "audio" | "video",
    link: string,
    caption?: string,
  ) {
    return this.send(phoneNumberId, accessToken, {
      messaging_product: "whatsapp",
      to,
      type,
      [type]: { link, caption },
    });
  }

  async sendTemplate(
    phoneNumberId: string,
    accessToken: string,
    to: string,
    name: string,
    language: string,
    components?: unknown[],
  ) {
    return this.send(phoneNumberId, accessToken, {
      messaging_product: "whatsapp",
      to,
      type: "template",
      template: { name, language: { code: language }, components },
    });
  }

  async sendInteractive(phoneNumberId: string, accessToken: string, to: string, interactive: unknown) {
    return this.send(phoneNumberId, accessToken, {
      messaging_product: "whatsapp",
      to,
      type: "interactive",
      interactive,
    });
  }

  async sendReaction(phoneNumberId: string, accessToken: string, to: string, wamid: string, emoji: string) {
    await this.send(phoneNumberId, accessToken, {
      messaging_product: "whatsapp",
      to,
      type: "reaction",
      reaction: { message_id: wamid, emoji },
    });
  }

  async downloadMedia(accessToken: string, mediaId: string) {
    const meta = await fetch(`${BASE}/${mediaId}`, { headers: { Authorization: `Bearer ${accessToken}` } });
    const info = (await meta.json()) as { url?: string; mime_type?: string };
    if (!meta.ok || !info.url) throw AppError.externalService("Could not resolve WhatsApp media URL.");
    const file = await fetch(info.url, { headers: { Authorization: `Bearer ${accessToken}` } });
    if (!file.ok) throw AppError.externalService("Could not download WhatsApp media.");
    return { bytes: await file.arrayBuffer(), contentType: info.mime_type ?? "application/octet-stream" };
  }

  private async send(phoneNumberId: string, accessToken: string, body: unknown): Promise<string> {
    const response = await fetch(`${BASE}/${phoneNumberId}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = (await response.json()) as { messages?: Array<{ id: string }>; error?: { message?: string } };
    if (!response.ok || !data.messages?.[0]?.id) {
      throw AppError.externalService(data.error?.message ?? "WhatsApp send failed.");
    }
    return data.messages[0].id;
  }
}
