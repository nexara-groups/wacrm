import { describe, expect, it } from "vitest";
import { SqlWabaConnectionRepository } from "../../src/modules/whatsapp-onboarding/infrastructure/sql-waba-connection-repository";
import { createMigratedTestDb } from "../helpers/test-db";

describe("WabaConnectionRepository tenant isolation", () => {
  it("never returns another tenant's connection", async () => {
    const { provider } = await createMigratedTestDb();
    await provider.query(`insert into tenants (id, name, slug) values ($1, $2, $3) /* no-tenant */`, [
      "tenant_a",
      "A",
      "a",
    ]);
    await provider.query(`insert into tenants (id, name, slug) values ($1, $2, $3) /* no-tenant */`, [
      "tenant_b",
      "B",
      "b",
    ]);

    const repo = new SqlWabaConnectionRepository(provider);
    await repo.upsert(
      { tenantId: "tenant_a" },
      {
        id: "conn_a",
        tenantId: "tenant_a",
        wabaId: "waba_a",
        businessId: null,
        phoneNumberId: "pn_a",
        displayPhoneNumber: "+1000",
        verifiedName: "A",
        encryptedAccessToken: "enc",
        onboardingMethod: "manual",
        status: "connected",
        tokenExpiresAt: null,
        webhookSubscribedAt: null,
      },
    );

    await expect(repo.findActive({ tenantId: "tenant_b" })).resolves.toBeNull();
    await expect(repo.findByPhoneNumberId({ tenantId: "tenant_b" }, "pn_a")).resolves.toBeNull();
    await expect(repo.findActive({ tenantId: "tenant_a" })).resolves.toMatchObject({
      phoneNumberId: "pn_a",
      tenantId: "tenant_a",
    });
  });
});
