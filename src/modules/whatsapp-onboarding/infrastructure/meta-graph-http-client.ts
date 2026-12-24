import { AppError } from "../../../shared/errors";
import type {
  MetaBusinessProfile,
  MetaGraphClient,
  MetaPhoneInfo,
  MetaTokenExchange,
} from "../domain/meta-graph-client";

const META_API_VERSION = "v21.0";
const META_API_BASE = `https://graph.facebook.com/${META_API_VERSION}`;

export class MetaGraphHttpClient implements MetaGraphClient {
  constructor(
    private readonly appId: string,
    private readonly appSecret: string,
  ) {}

  async exchangeCode(code: string): Promise<MetaTokenExchange> {
    const url = new URL(`${META_API_BASE}/oauth/access_token`);
    url.searchParams.set("client_id", this.appId);
    url.searchParams.set("client_secret", this.appSecret);
    url.searchParams.set("code", code);
    const data = await this.getJson<{ access_token?: string; expires_in?: number }>(url.toString());
    if (!data.access_token) throw AppError.externalService("Meta did not return an access token.");
    return { accessToken: data.access_token, expiresIn: data.expires_in };
  }

  async listPhoneNumbers(wabaId: string, accessToken: string): Promise<readonly MetaPhoneInfo[]> {
    const data = await this.getJson<{
      data?: Array<{ id?: string; display_phone_number?: string; verified_name?: string }>;
    }>(
      `${META_API_BASE}/${wabaId}/phone_numbers?fields=id,display_phone_number,verified_name,is_on_biz_app,platform_type`,
      accessToken,
    );
    return (data.data ?? [])
      .filter((phone): phone is {
        id: string;
        display_phone_number?: string;
        verified_name?: string;
        is_on_biz_app?: boolean;
        platform_type?: string;
      } => Boolean(phone.id))
      .map((phone) => ({
        id: phone.id,
        displayPhoneNumber: phone.display_phone_number ?? "",
        verifiedName: phone.verified_name,
        isOnBizApp: phone.is_on_biz_app,
        platformType: phone.platform_type,
      }));
  }

  async registerPhone(phoneNumberId: string, accessToken: string, pin?: string): Promise<void> {
    const body: Record<string, string> = { messaging_product: "whatsapp" };
    if (pin) body.pin = pin;
    await this.postJson(`${META_API_BASE}/${phoneNumberId}/register`, accessToken, body, true);
  }

  async subscribeWaba(wabaId: string, accessToken: string): Promise<void> {
    await this.postJson(`${META_API_BASE}/${wabaId}/subscribed_apps`, accessToken, {}, true);
  }

  async getPhoneInfo(phoneNumberId: string, accessToken: string): Promise<MetaPhoneInfo> {
    const data = await this.getJson<{
      id?: string;
      display_phone_number?: string;
      verified_name?: string;
      is_on_biz_app?: boolean;
      platform_type?: string;
    }>(
      `${META_API_BASE}/${phoneNumberId}?fields=id,display_phone_number,verified_name,is_on_biz_app,platform_type`,
      accessToken,
    );
    return {
      id: data.id ?? phoneNumberId,
      displayPhoneNumber: data.display_phone_number ?? "",
      verifiedName: data.verified_name,
      isOnBizApp: data.is_on_biz_app,
      platformType: data.platform_type,
    };
  }

  async getBusinessProfile(phoneNumberId: string, accessToken: string): Promise<MetaBusinessProfile> {
    const data = await this.getJson<{
      data?: Array<{
        about?: string;
        address?: string;
        description?: string;
        email?: string;
        profile_picture_url?: string;
        websites?: string[];
        vertical?: string;
      }>;
    }>(
      `${META_API_BASE}/${phoneNumberId}/whatsapp_business_profile?fields=about,address,description,email,profile_picture_url,websites,vertical`,
      accessToken,
    );
    const profile = data.data?.[0] ?? {};
    return {
      about: profile.about,
      address: profile.address,
      description: profile.description,
      email: profile.email,
      profilePictureUrl: profile.profile_picture_url,
      websites: profile.websites ?? [],
      vertical: profile.vertical,
    };
  }

  async updateBusinessProfile(
    phoneNumberId: string,
    accessToken: string,
    profile: MetaBusinessProfile,
  ): Promise<void> {
    await this.postJson(`${META_API_BASE}/${phoneNumberId}/whatsapp_business_profile`, accessToken, {
      messaging_product: "whatsapp",
      about: profile.about,
      address: profile.address,
      description: profile.description,
      email: profile.email,
      websites: profile.websites,
      vertical: profile.vertical,
    });
  }

  async uploadProfilePhoto(input: {
    accessToken: string;
    bytes: ArrayBuffer;
    contentType: string;
    filename: string;
  }): Promise<string> {
    const startUrl = new URL(`${META_API_BASE}/${this.appId}/uploads`);
    startUrl.searchParams.set("file_length", String(input.bytes.byteLength));
    startUrl.searchParams.set("file_type", input.contentType);
    startUrl.searchParams.set("file_name", input.filename);
    const session = await this.postJson<{ id?: string }>(startUrl.toString(), input.accessToken, {});
    if (!session.id) throw AppError.externalService("Meta did not return an upload session.");

    const uploadResponse = await fetch(`${META_API_BASE}/${session.id}`, {
      method: "POST",
      headers: {
        Authorization: `OAuth ${input.accessToken}`,
        file_offset: "0",
        "Content-Type": input.contentType,
      },
      body: input.bytes,
    });
    const uploaded = (await uploadResponse.json()) as { h?: string; error?: { message?: string } };
    if (!uploadResponse.ok || !uploaded.h) {
      throw AppError.externalService(uploaded.error?.message ?? "Meta resumable upload failed.");
    }
    return uploaded.h;
  }

  async setProfilePictureHandle(
    phoneNumberId: string,
    accessToken: string,
    handle: string,
  ): Promise<void> {
    await this.postJson(`${META_API_BASE}/${phoneNumberId}/whatsapp_business_profile`, accessToken, {
      messaging_product: "whatsapp",
      profile_picture_handle: handle,
    });
  }

  private async getJson<T>(url: string, accessToken?: string): Promise<T> {
    const response = await fetch(url, {
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
    });
    return this.parse<T>(response);
  }

  private async postJson<T>(
    url: string,
    accessToken: string,
    body: unknown,
    ignoreAlreadyDone = false,
  ): Promise<T> {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
    if (ignoreAlreadyDone && !response.ok) {
      const text = await response.text();
      if (/already/i.test(text)) return {} as T;
      throw AppError.externalService(extractMetaError(text) ?? `Meta API error ${response.status}`);
    }
    return this.parse<T>(response);
  }

  private async parse<T>(response: Response): Promise<T> {
    const text = await response.text();
    if (!response.ok) {
      throw AppError.externalService(extractMetaError(text) ?? `Meta API error ${response.status}`);
    }
    return (text ? JSON.parse(text) : {}) as T;
  }
}

function extractMetaError(text: string): string | null {
  try {
    const parsed = JSON.parse(text) as { error?: { message?: string } };
    return parsed.error?.message ?? null;
  } catch {
    return text || null;
  }
}
