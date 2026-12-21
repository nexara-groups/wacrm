import { describe, expect, it, vi } from "vitest";
import { PermissionService } from "../../src/core/rbac";
import { SqlTemplatesRepository } from "../../src/modules/templates/infrastructure/sql-templates-repository";
import { TemplatesService } from "../../src/modules/templates/application/templates-service";
import { SqlWabaConnectionRepository } from "../../src/modules/whatsapp-onboarding/infrastructure/sql-waba-connection-repository";
import { createMigratedTestDb } from "../helpers/test-db";
import type { RequestContext } from "../../src/core/context";

describe("TemplatesService", () => {
  it("syncs Meta templates into the tenant library", async () => {
    const { provider } = await createMigratedTestDb();
    await provider.query(`insert into tenants (id, name, slug) values ($1, $2, $3) /* no-tenant */`, ["tenant_1", "A", "a"]);
    const connections = new SqlWabaConnectionRepository(provider);
    await connections.upsert(
      { tenantId: "tenant_1" },
      {
        id: "c1",
        tenantId: "tenant_1",
        wabaId: "waba_1",
        businessId: null,
        phoneNumberId: "pn_1",
        displayPhoneNumber: "+1",
        verifiedName: "A",
        encryptedAccessToken: "enc:token",
        onboardingMethod: "manual",
        status: "connected",
        tokenExpiresAt: null,
        webhookSubscribedAt: null,
      },
    );
    const service = new TemplatesService(
      new SqlTemplatesRepository(provider),
      connections,
      {
        listTemplates: vi.fn(async () => [{
          id: "mt1",
          name: "hello_world",
          status: "APPROVED",
          category: "UTILITY",
          language: "en_US",
          components: [{ type: "BODY", text: "Hello" }],
        }]),
        createTemplate: vi.fn(),
        deleteTemplate: vi.fn(),
        uploadImageHeader: vi.fn(),
      },
      new PermissionService(),
      { decrypt: async (value) => value.replace("enc:", "") },
    );
    const ctx: RequestContext = {
      requestId: "r",
      accessToken: "t",
      user: { userId: "u1", tenantId: "tenant_1", email: "a@b.c", role: "owner" },
      tenant: { tenantId: "tenant_1" },
    };
    const synced = await service.sync(ctx);
    expect(synced.ok).toBe(true);
    const listed = await service.list(ctx);
    expect(listed.ok).toBe(true);
    if (listed.ok) expect(listed.value[0]?.name).toBe("hello_world");
  });
});
