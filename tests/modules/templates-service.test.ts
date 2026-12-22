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
        }, {
          id: "mt2",
          name: "promo_blast",
          status: "REJECTED",
          category: "MARKETING",
          language: "en_US",
          components: [{ type: "BODY", text: "Sale" }],
          rejectedReason: "INVALID_FORMAT",
        }]),
        createTemplate: vi.fn(),
        editTemplate: vi.fn(),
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
    if (listed.ok) {
      expect(listed.value.find((item) => item.name === "hello_world")?.name).toBe("hello_world");
      expect(listed.value.find((item) => item.name === "promo_blast")?.rejectionReason).toBe("INVALID_FORMAT");
    }
  });

  it("stores the webhook rejection reason on a rejected template", async () => {
    const { provider } = await createMigratedTestDb();
    await provider.query(`insert into tenants (id, name, slug) values ($1, $2, $3) /* no-tenant */`, ["tenant_1", "A", "a"]);
    const repo = new SqlTemplatesRepository(provider);
    await repo.upsert(
      { tenantId: "tenant_1" },
      {
        id: "tpl_1",
        tenantId: "tenant_1",
        name: "promo_blast",
        category: "MARKETING",
        language: "en_US",
        headerType: null,
        headerContent: null,
        bodyText: "Sale",
        footerText: null,
        buttonsJson: null,
        status: "PENDING",
        metaTemplateId: "mt2",
        rejectionReason: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    );
    const service = new TemplatesService(
      repo,
      new SqlWabaConnectionRepository(provider),
      { listTemplates: vi.fn(), createTemplate: vi.fn(), editTemplate: vi.fn(), deleteTemplate: vi.fn(), uploadImageHeader: vi.fn() },
      new PermissionService(),
      { decrypt: async (value) => value },
    );
    await service.applyStatusUpdate("tenant_1", "promo_blast", "en_US", "REJECTED", "mt2", "INVALID_FORMAT: Variables are adjacent.");
    const listed = await service.list({
      requestId: "r",
      accessToken: "t",
      user: { userId: "u1", tenantId: "tenant_1", email: "a@b.c", role: "owner" },
      tenant: { tenantId: "tenant_1" },
    });
    expect(listed.ok).toBe(true);
    if (listed.ok) {
      expect(listed.value[0]?.status).toBe("REJECTED");
      expect(listed.value[0]?.rejectionReason).toBe("INVALID_FORMAT: Variables are adjacent.");
    }
  });

  it("submits Meta body examples when the template uses positional variables", async () => {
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
    const createTemplate = vi.fn(async () => ({ id: "mt_new", status: "PENDING" }));
    const service = new TemplatesService(
      new SqlTemplatesRepository(provider),
      connections,
      {
        listTemplates: vi.fn(),
        createTemplate,
        deleteTemplate: vi.fn(),
        editTemplate: vi.fn(),
        uploadImageHeader: vi.fn(),
      },
      new PermissionService(),
      { decrypt: async (value) => value.replace("enc:", "") },
    );
    const result = await service.create(
      {
        requestId: "r",
        accessToken: "t",
        user: { userId: "u1", tenantId: "tenant_1", email: "a@b.c", role: "owner" },
        tenant: { tenantId: "tenant_1" },
      },
      {
        name: "Order Ready",
        category: "UTILITY",
        language: "en_US",
        bodyText: "Hello {{1}}, your order {{2}} is ready.",
        footerText: "Nexara",
      },
    );
    expect(result.ok).toBe(true);
    expect(createTemplate).toHaveBeenCalledWith(
      "waba_1",
      "token",
      expect.objectContaining({
        name: "order_ready",
        category: "UTILITY",
        language: "en_US",
        components: expect.arrayContaining([
          expect.objectContaining({
            type: "BODY",
            example: { body_text: [["Alex", "A12345"]] },
          }),
        ]),
      }),
    );
  });

  it("edits a rejected template through Meta and clears the rejection locally", async () => {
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
    const repo = new SqlTemplatesRepository(provider);
    await repo.upsert(
      { tenantId: "tenant_1" },
      {
        id: "tpl_1",
        tenantId: "tenant_1",
        name: "promo_blast",
        category: "MARKETING",
        language: "en_US",
        headerType: null,
        headerContent: null,
        bodyText: "Sale {{1}}{{2}}",
        footerText: null,
        buttonsJson: null,
        status: "REJECTED",
        metaTemplateId: "mt_edit",
        rejectionReason: "INVALID_FORMAT",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    );
    const editTemplate = vi.fn(async () => ({ success: true }));
    const service = new TemplatesService(
      repo,
      connections,
      {
        listTemplates: vi.fn(),
        createTemplate: vi.fn(),
        editTemplate,
        deleteTemplate: vi.fn(),
        uploadImageHeader: vi.fn(),
      },
      new PermissionService(),
      { decrypt: async (value) => value.replace("enc:", "") },
    );
    const result = await service.update(
      {
        requestId: "r",
        accessToken: "t",
        user: { userId: "u1", tenantId: "tenant_1", email: "a@b.c", role: "owner" },
        tenant: { tenantId: "tenant_1" },
      },
      "tpl_1",
      {
        name: "ignored_name",
        category: "UTILITY",
        language: "hi",
        bodyText: "Hello {{1}}, your order is ready.",
        footerText: "Nexara",
      },
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.name).toBe("promo_blast");
    expect(result.value.language).toBe("en_US");
    expect(result.value.category).toBe("UTILITY");
    expect(result.value.status).toBe("PENDING");
    expect(result.value.rejectionReason).toBeNull();
    expect(editTemplate).toHaveBeenCalledWith(
      "mt_edit",
      "token",
      expect.objectContaining({
        category: "UTILITY",
        components: expect.arrayContaining([expect.objectContaining({ type: "BODY" })]),
      }),
    );
  });
});

