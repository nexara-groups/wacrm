import { AppError } from "../../../shared/errors";
import { err, ok, type Result } from "../../../shared/result";
import type { EventBus } from "../../../core/events";
import { isAuthenticated, type RequestContext } from "../../../core/context";
import type { PermissionService } from "../../../core/rbac";
import type { StorageProvider } from "../../../core/storage";
import type { MetaGraphClient } from "../domain/meta-graph-client";
import { validateBusinessProfile, validateProfilePhoto } from "../domain/profile-validation";
import { resolveRegistrationPin } from "../domain/registration-pin";
import { shouldSkipPhoneRegistration } from "../domain/embedded-signup-launch";
import type {
  WabaConnectionRepository,
  WhatsAppBusinessProfileRepository,
} from "../domain/repositories";
import type {
  BusinessProfileInput,
  OnboardingMethod,
  WabaConnectionRecord,
  WhatsAppBusinessProfileRecord,
} from "../domain/types";

export interface TokenCrypto {
  encrypt(plaintext: string): Promise<string>;
  decrypt(payload: string): Promise<string>;
}

export interface EmbeddedSignupInput {
  readonly code: string;
  readonly wabaId: string;
  readonly phoneNumberId?: string;
  readonly businessId?: string;
  readonly pin?: string;
  readonly finishEvent?: string;
  readonly isOnBizApp?: boolean;
}

export interface ManualConnectInput {
  readonly accessToken: string;
  readonly wabaId: string;
  readonly phoneNumberId: string;
  readonly businessId?: string;
  readonly pin?: string;
}

export interface ConnectionStatusView {
  readonly connected: boolean;
  readonly wabaId: string | null;
  readonly phoneNumberId: string | null;
  readonly displayPhoneNumber: string | null;
  readonly verifiedName: string | null;
  readonly onboardingMethod: OnboardingMethod | null;
  readonly status: string | null;
  readonly webhookSubscribedAt: string | null;
}

export class WhatsappOnboardingService {
  constructor(
    private readonly connections: WabaConnectionRepository,
    private readonly profiles: WhatsAppBusinessProfileRepository,
    private readonly meta: MetaGraphClient,
    private readonly permissions: PermissionService,
    private readonly events: EventBus,
    private readonly crypto: TokenCrypto,
    private readonly storage?: StorageProvider,
  ) {}

  async completeEmbeddedSignup(
    ctx: RequestContext,
    input: EmbeddedSignupInput,
  ): Promise<Result<ConnectionStatusView>> {
    try {
      const auth = this.requireAuth(ctx, "waba:connect");
      if (!input.code || !input.wabaId) {
        throw AppError.validation("Embedded Signup requires an authorization code and waba_id.");
      }
      const token = await this.meta.exchangeCode(input.code);
      const phoneNumberId = await this.resolvePhoneNumberId(input.wabaId, input.phoneNumberId, token.accessToken);
      return ok(
        await this.persistConnection(auth.tenantId, {
          accessToken: token.accessToken,
          expiresIn: token.expiresIn,
          wabaId: input.wabaId,
          phoneNumberId,
          businessId: input.businessId,
          pin: input.pin,
          method: "embedded_signup",
          finishEvent: input.finishEvent,
          isOnBizApp: input.isOnBizApp,
        }),
      );
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async connectManual(ctx: RequestContext, input: ManualConnectInput): Promise<Result<ConnectionStatusView>> {
    try {
      const auth = this.requireAuth(ctx, "waba:connect");
      if (auth.role !== "owner" && auth.role !== "admin") {
        throw AppError.forbidden("Manual connect is limited to owners and admins.");
      }
      if (!input.accessToken || !input.wabaId || !input.phoneNumberId) {
        throw AppError.validation("Manual connect requires access token, WABA ID, and phone number ID.");
      }
      return ok(
        await this.persistConnection(auth.tenantId, {
          accessToken: input.accessToken,
          wabaId: input.wabaId,
          phoneNumberId: input.phoneNumberId,
          businessId: input.businessId,
          pin: input.pin,
          method: "manual",
        }),
      );
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async getStatus(ctx: RequestContext): Promise<Result<ConnectionStatusView>> {
    try {
      const auth = this.requireAuth(ctx, "waba:read");
      const connection = await this.connections.findActive({ tenantId: auth.tenantId });
      return ok(toStatus(connection));
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async disconnect(ctx: RequestContext): Promise<Result<{ disconnected: true }>> {
    try {
      const auth = this.requireAuth(ctx, "waba:disconnect");
      const current = await this.connections.findActive({ tenantId: auth.tenantId });
      await this.connections.disconnect({ tenantId: auth.tenantId });
      if (current) {
        await this.events.publish({
          type: "WhatsAppDisconnected",
          occurredAt: Date.now(),
          tenantId: auth.tenantId,
          phoneNumberId: current.phoneNumberId,
        });
      }
      return ok({ disconnected: true });
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async getBusinessProfile(ctx: RequestContext): Promise<Result<WhatsAppBusinessProfileRecord>> {
    try {
      const auth = this.requireAuth(ctx, "waba:profile:read");
      const connection = await this.requireConnection(auth.tenantId);
      const token = await this.crypto.decrypt(connection.encryptedAccessToken);
      const live = await this.meta.getBusinessProfile(connection.phoneNumberId, token);
      const existing = await this.profiles.find({ tenantId: auth.tenantId }, connection.phoneNumberId);
      const saved = await this.profiles.upsert(
        { tenantId: auth.tenantId },
        {
          tenantId: auth.tenantId,
          phoneNumberId: connection.phoneNumberId,
          about: live.about ?? null,
          description: live.description ?? null,
          vertical: live.vertical ?? null,
          address: live.address ?? null,
          email: live.email ?? null,
          websites: live.websites ?? [],
          profilePictureUrl: live.profilePictureUrl ?? existing?.profilePictureUrl ?? null,
          profilePictureR2Key: existing?.profilePictureR2Key ?? null,
          lastSyncedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      );
      return ok(saved);
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async updateBusinessProfile(
    ctx: RequestContext,
    input: BusinessProfileInput,
  ): Promise<Result<WhatsAppBusinessProfileRecord>> {
    try {
      const auth = this.requireAuth(ctx, "waba:profile:update");
      const validated = validateBusinessProfile(input);
      const connection = await this.requireConnection(auth.tenantId);
      const token = await this.crypto.decrypt(connection.encryptedAccessToken);
      await this.meta.updateBusinessProfile(connection.phoneNumberId, token, {
        about: validated.about,
        description: validated.description,
        vertical: validated.vertical,
        address: validated.address,
        email: validated.email,
        websites: validated.websites,
      });
      return this.getBusinessProfile(ctx);
    } catch (error) {
      return err(toAppError(error));
    }
  }

  async uploadProfilePhoto(
    ctx: RequestContext,
    file: { bytes: ArrayBuffer; contentType: string; filename: string },
  ): Promise<Result<WhatsAppBusinessProfileRecord>> {
    try {
      const auth = this.requireAuth(ctx, "waba:profile:update");
      validateProfilePhoto(file.contentType, file.bytes.byteLength);
      const connection = await this.requireConnection(auth.tenantId);
      const token = await this.crypto.decrypt(connection.encryptedAccessToken);
      let r2Key: string | null = null;
      let previewUrl: string | null = null;
      if (this.storage) {
        const stored = await this.storage.putObject({
          tenantId: auth.tenantId,
          prefix: "whatsapp-profile",
          contentType: file.contentType,
          bytes: file.bytes,
          filename: file.filename,
        });
        r2Key = stored.key;
        previewUrl = stored.url;
      }
      const handle = await this.meta.uploadProfilePhoto({
        accessToken: token,
        bytes: file.bytes,
        contentType: file.contentType,
        filename: file.filename,
      });
      await this.meta.setProfilePictureHandle(connection.phoneNumberId, token, handle);
      const live = await this.meta.getBusinessProfile(connection.phoneNumberId, token);
      const saved = await this.profiles.upsert(
        { tenantId: auth.tenantId },
        {
          tenantId: auth.tenantId,
          phoneNumberId: connection.phoneNumberId,
          about: live.about ?? null,
          description: live.description ?? null,
          vertical: live.vertical ?? null,
          address: live.address ?? null,
          email: live.email ?? null,
          websites: live.websites ?? [],
          profilePictureUrl: live.profilePictureUrl ?? previewUrl,
          profilePictureR2Key: r2Key,
          lastSyncedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      );
      return ok(saved);
    } catch (error) {
      return err(toAppError(error));
    }
  }

  private async persistConnection(
    tenantId: string,
    input: {
      accessToken: string;
      expiresIn?: number;
      wabaId: string;
      phoneNumberId: string;
      businessId?: string;
      pin?: string;
      method: OnboardingMethod;
      finishEvent?: string;
      isOnBizApp?: boolean;
    },
  ): Promise<ConnectionStatusView> {
    const phone = await this.meta.getPhoneInfo(input.phoneNumberId, input.accessToken);
    if (
      !shouldSkipPhoneRegistration({
        finishEvent: input.finishEvent,
        isOnBizApp: input.isOnBizApp === true || phone.isOnBizApp === true,
      })
    ) {
      await this.meta.registerPhone(input.phoneNumberId, input.accessToken, resolveRegistrationPin(input.pin));
    }
    await this.meta.subscribeWaba(input.wabaId, input.accessToken);
    const encrypted = await this.crypto.encrypt(input.accessToken);
    const expiresAt =
      input.expiresIn && input.expiresIn > 0
        ? new Date(Date.now() + input.expiresIn * 1000).toISOString()
        : null;
    const saved = await this.connections.upsert(
      { tenantId },
      {
        id: crypto.randomUUID(),
        tenantId,
        wabaId: input.wabaId,
        businessId: input.businessId ?? null,
        phoneNumberId: input.phoneNumberId,
        displayPhoneNumber: phone.displayPhoneNumber || null,
        verifiedName: phone.verifiedName ?? null,
        encryptedAccessToken: encrypted,
        onboardingMethod: input.method,
        status: "connected",
        tokenExpiresAt: expiresAt,
        webhookSubscribedAt: new Date().toISOString(),
      },
    );
    await this.events.publish({
      type: "WhatsAppConnected",
      occurredAt: Date.now(),
      tenantId,
      phoneNumberId: saved.phoneNumberId,
      wabaId: saved.wabaId,
    });
    return toStatus(saved);
  }

  private async resolvePhoneNumberId(wabaId: string, phoneNumberId: string | undefined, accessToken: string) {
    if (phoneNumberId) return phoneNumberId;
    const phones = await this.meta.listPhoneNumbers(wabaId, accessToken);
    const resolved = phones[0]?.id;
    if (!resolved) {
      throw AppError.validation("Meta did not return a phone number for this WhatsApp Business account.");
    }
    return resolved;
  }

  private requireAuth(ctx: RequestContext, permission: Parameters<PermissionService["canInTenant"]>[1]) {
    if (!isAuthenticated(ctx)) throw AppError.unauthenticated();
    this.permissions.assertInTenant(ctx.user, permission, ctx.tenant.tenantId);
    return ctx.user;
  }

  private async requireConnection(tenantId: string): Promise<WabaConnectionRecord> {
    const connection = await this.connections.findActive({ tenantId });
    if (!connection) throw AppError.notFound("WhatsApp is not connected for this workspace.");
    return connection;
  }
}

function toStatus(connection: WabaConnectionRecord | null): ConnectionStatusView {
  return {
    connected: Boolean(connection),
    wabaId: connection?.wabaId ?? null,
    phoneNumberId: connection?.phoneNumberId ?? null,
    displayPhoneNumber: connection?.displayPhoneNumber ?? null,
    verifiedName: connection?.verifiedName ?? null,
    onboardingMethod: connection?.onboardingMethod ?? null,
    status: connection?.status ?? null,
    webhookSubscribedAt: connection?.webhookSubscribedAt ?? null,
  };
}

function toAppError(error: unknown): AppError {
  return error instanceof AppError ? error : AppError.externalService("WhatsApp onboarding failed", error);
}
