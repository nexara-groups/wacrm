import { AppError } from "../../../shared/errors";
import type { MetaTemplateClient } from "../domain/types";

const BASE = "https://graph.facebook.com/v21.0";

export class MetaTemplateHttpClient implements MetaTemplateClient {
  constructor(private readonly appId: string) {}

  async listTemplates(wabaId: string, accessToken: string) {
    const data = await this.getJson<{ data?: Array<{
      id: string;
      name: string;
      status: string;
      category: string;
      language: string;
      components?: unknown[];
      rejected_reason?: string | null;
    }> }>(
      `${BASE}/${wabaId}/message_templates?limit=200&fields=id,name,status,category,language,components,rejected_reason`,
      accessToken,
    );
    return (data.data ?? []).map((item) => ({
      id: item.id,
      name: item.name,
      status: item.status,
      category: item.category,
      language: item.language,
      components: item.components,
      rejectedReason: item.rejected_reason ?? null,
    }));
  }

  async createTemplate(wabaId: string, accessToken: string, payload: unknown) {
    return this.postJson<{ id: string; status: string }>(`${BASE}/${wabaId}/message_templates`, accessToken, payload);
  }

  async editTemplate(metaTemplateId: string, accessToken: string, payload: unknown) {
    return this.postJson<{ success?: boolean; status?: string }>(`${BASE}/${metaTemplateId}`, accessToken, payload);
  }

  async deleteTemplate(wabaId: string, accessToken: string, name: string) {
    const url = new URL(`${BASE}/${wabaId}/message_templates`);
    url.searchParams.set("name", name);
    const response = await fetch(url, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!response.ok) throw AppError.externalService(`Meta template delete failed (${response.status})`);
  }

  async uploadImageHeader(accessToken: string, bytes: ArrayBuffer, contentType: string, filename: string) {
    const start = new URL(`${BASE}/${this.appId}/uploads`);
    start.searchParams.set("file_length", String(bytes.byteLength));
    start.searchParams.set("file_type", contentType);
    start.searchParams.set("file_name", filename);
    const session = await this.postJson<{ id?: string }>(start.toString(), accessToken, {});
    if (!session.id) throw AppError.externalService("Meta did not return an upload session.");
    const response = await fetch(`${BASE}/${session.id}`, {
      method: "POST",
      headers: {
        Authorization: `OAuth ${accessToken}`,
        file_offset: "0",
        "Content-Type": contentType,
      },
      body: bytes,
    });
    const uploaded = (await response.json()) as { h?: string; error?: { message?: string } };
    if (!response.ok || !uploaded.h) {
      throw AppError.externalService(uploaded.error?.message ?? "Meta resumable upload failed.");
    }
    return uploaded.h;
  }

  private async getJson<T>(url: string, accessToken: string): Promise<T> {
    const response = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` } });
    return this.parse<T>(response);
  }

  private async postJson<T>(url: string, accessToken: string, body: unknown): Promise<T> {
    const response = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return this.parse<T>(response);
  }

  private async parse<T>(response: Response): Promise<T> {
    const text = await response.text();
    if (!response.ok) {
      let message = `Meta API error ${response.status}`;
      try {
        message = (JSON.parse(text) as { error?: { message?: string } }).error?.message ?? message;
      } catch {
        // keep fallback
      }
      throw AppError.externalService(message);
    }
    return (text ? JSON.parse(text) : {}) as T;
  }
}
