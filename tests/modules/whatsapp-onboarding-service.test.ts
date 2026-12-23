import { describe, expect, it, vi } from "vitest";
import { PermissionService } from "../../src/core/rbac";
import { InMemoryEventBus } from "../../src/infrastructure/events/in-memory-event-bus";
import { MemoryStorageProvider } from "../../src/core/storage/providers/memory-storage-provider";
import { WhatsappOnboardingService } from "../../src/modules/whatsapp-onboarding/application/whatsapp-onboarding-service";
import { SqlWabaConnectionRepository } from "../../src/modules/whatsapp-onboarding/infrastructure/sql-waba-connection-repository";
import { SqlWhatsAppBusinessProfileRepository } from "../../src/modules/whatsapp-onboarding/infrastructure/sql-business-profile-repository";
import type { MetaGraphClient } from "../../src/modules/whatsapp-onboarding/domain/meta-graph-client";
import { createMigratedTestDb } from "../helpers/test-db";
import type { RequestContext } from "../../src/core/context";

function ownerContext(): RequestContext {
  return {
    requestId: "req_1",
    accessToken: "token",
    user: {
      userId: "user_1",
      tenantId: "tenant_1",
      email: "owner@example.test",
      role: "owner",
    },
    tenant: { tenantId: "tenant_1" },
  };
}

function fakeMeta(): MetaGraphClient {
  return {
    exchangeCode: vi.fn(async () => ({ accessToken: "meta-token", expiresIn: 3600 })),
    listPhoneNumbers: vi.fn(async () => [
      { id: "pn_from_graph", displayPhoneNumber: "+15550000", verifiedName: "Nexara" },
    ]),
    registerPhone: vi.fn(async () => undefined),
    subscribeWaba: vi.fn(async () => undefined),
    getPhoneInfo: vi.fn(async () => ({
      id: "pn_1",
      displayPhoneNumber: "+15551212",
      verifiedName: "Nexara",
    })),
    getBusinessProfile: vi.fn(async () => ({
      about: "Hello",
      description: "Desc",
      vertical: "RETAIL",
      address: "1 Main",
      email: "hello@example.test",
      websites: ["https://nexara.example"],
      profilePictureUrl: "https://cdn.example/p.png",
    })),
    updateBusinessProfile: vi.fn(async () => undefined),
    uploadProfilePhoto: vi.fn(async () => "handle_1"),
    setProfilePictureHandle: vi.fn(async () => undefined),
  };
}

async function createService() {
  const { provider } = await createMigratedTestDb();
  await provider.query(`insert into tenants (id, name, slug) values ($1, $2, $3) /* no-tenant */`, [
    "tenant_1",
    "Nexara",
    "nexara",
  ]);
  const meta = fakeMeta();
  const service = new WhatsappOnboardingService(
    new SqlWabaConnectionRepository(provider),
    new SqlWhatsAppBusinessProfileRepository(provider),
    meta,
    new PermissionService(),
    new InMemoryEventBus(),
    {
      encrypt: async (value) => `enc:${value}`,
      decrypt: async (value) => value.replace(/^enc:/, ""),
    },
    new MemoryStorageProvider(),
  );
  return { service, meta };
}

describe("WhatsappOnboardingService", () => {
  it("exchanges an Embedded Signup code and persists the connection", async () => {
    const { service, meta } = await createService();
    const result = await service.completeEmbeddedSignup(ownerContext(), {
      code: "auth-code",
      wabaId: "waba_1",
      phoneNumberId: "pn_1",
      businessId: "biz_1",
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.connected).toBe(true);
      expect(result.value.wabaId).toBe("waba_1");
    }
    expect(meta.exchangeCode).toHaveBeenCalledWith("auth-code");
    expect(meta.registerPhone).toHaveBeenCalledWith("pn_1", "meta-token", expect.stringMatching(/^\d{6}$/));
    expect(meta.subscribeWaba).toHaveBeenCalled();
  });

  it("uses a provided 6-digit PIN when registering the phone", async () => {
    const { service, meta } = await createService();
    const result = await service.completeEmbeddedSignup(ownerContext(), {
      code: "auth-code",
      wabaId: "waba_1",
      phoneNumberId: "pn_1",
      pin: "123456",
    });
    expect(result.ok).toBe(true);
    expect(meta.registerPhone).toHaveBeenCalledWith("pn_1", "meta-token", "123456");
  });

  it("rejects a PIN that is not 6 digits", async () => {
    const { service, meta } = await createService();
    const result = await service.connectManual(ownerContext(), {
      accessToken: "manual-token",
      wabaId: "waba_1",
      phoneNumberId: "pn_1",
      pin: "12ab",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("VALIDATION");
    expect(meta.registerPhone).not.toHaveBeenCalled();
  });

  it("skips Cloud API PIN registration for WhatsApp Business App coexistence", async () => {
    const { service, meta } = await createService();
    const result = await service.completeEmbeddedSignup(ownerContext(), {
      code: "auth-code",
      wabaId: "waba_1",
      phoneNumberId: "pn_1",
      finishEvent: "FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING",
    });
    expect(result.ok).toBe(true);
    expect(meta.registerPhone).not.toHaveBeenCalled();
    expect(meta.subscribeWaba).toHaveBeenCalledWith("waba_1", "meta-token");
  });

  it("skips registration when the v5 session reports is_on_biz_app", async () => {
    const { service, meta } = await createService();
    const result = await service.completeEmbeddedSignup(ownerContext(), {
      code: "auth-code",
      wabaId: "msg_acct_1",
      phoneNumberId: "pn_1",
      finishEvent: "FINISH",
      isOnBizApp: true,
    });
    expect(result.ok).toBe(true);
    expect(meta.registerPhone).not.toHaveBeenCalled();
    expect(meta.subscribeWaba).toHaveBeenCalledWith("msg_acct_1", "meta-token");
  });

  it("skips registration when Meta reports the number is already on the WhatsApp Business app", async () => {
    const { service, meta } = await createService();
    meta.getPhoneInfo = vi.fn(async () => ({
      id: "pn_1",
      displayPhoneNumber: "+15551212",
      verifiedName: "Nexara",
      isOnBizApp: true,
      platformType: "CLOUD_API",
    }));
    const result = await service.completeEmbeddedSignup(ownerContext(), {
      code: "auth-code",
      wabaId: "waba_1",
      phoneNumberId: "pn_1",
      finishEvent: "FINISH",
    });
    expect(result.ok).toBe(true);
    expect(meta.registerPhone).not.toHaveBeenCalled();
  });

  it("looks up the phone number when Embedded Signup only returns a WABA", async () => {
    const { service, meta } = await createService();
    const result = await service.completeEmbeddedSignup(ownerContext(), {
      code: "auth-code",
      wabaId: "waba_only",
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.phoneNumberId).toBe("pn_from_graph");
    expect(meta.listPhoneNumbers).toHaveBeenCalledWith("waba_only", "meta-token");
  });

  it("connects with the manual fallback", async () => {
    const { service, meta } = await createService();
    const result = await service.connectManual(ownerContext(), {
      accessToken: "manual-token",
      wabaId: "waba_1",
      phoneNumberId: "pn_1",
    });
    expect(result.ok).toBe(true);
    expect(meta.registerPhone).toHaveBeenCalledWith("pn_1", "manual-token", expect.stringMatching(/^\d{6}$/));
  });

  it("validates Business Profile limits before calling Meta", async () => {
    const { service, meta } = await createService();
    await service.connectManual(ownerContext(), {
      accessToken: "manual-token",
      wabaId: "waba_1",
      phoneNumberId: "pn_1",
    });
    const result = await service.updateBusinessProfile(ownerContext(), {
      about: "x".repeat(140),
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("VALIDATION");
    expect(meta.updateBusinessProfile).not.toHaveBeenCalled();
  });

  it("uploads a profile photo through R2 and Meta resumable upload", async () => {
    const { service, meta } = await createService();
    await service.connectManual(ownerContext(), {
      accessToken: "manual-token",
      wabaId: "waba_1",
      phoneNumberId: "pn_1",
    });
    const bytes = new Uint8Array([1, 2, 3, 4]).buffer;
    const result = await service.uploadProfilePhoto(ownerContext(), {
      bytes,
      contentType: "image/png",
      filename: "logo.png",
    });
    expect(result.ok).toBe(true);
    expect(meta.uploadProfilePhoto).toHaveBeenCalled();
    expect(meta.setProfilePictureHandle).toHaveBeenCalledWith("pn_1", "manual-token", "handle_1");
  });
});
