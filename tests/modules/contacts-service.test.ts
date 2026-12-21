import { describe, expect, it } from "vitest";
import { PermissionService } from "../../src/core/rbac";
import { ContactsService } from "../../src/modules/contacts/application/contacts-service";
import { SqlContactsRepository } from "../../src/modules/contacts/infrastructure/sql-contacts-repository";
import { createMigratedTestDb } from "../helpers/test-db";
import type { RequestContext } from "../../src/core/context";

function ctx(tenantId = "tenant_1"): RequestContext {
  return {
    requestId: "r1",
    accessToken: "t",
    user: { userId: "u1", tenantId, email: "a@b.c", role: "owner" },
    tenant: { tenantId },
  };
}

describe("ContactsService", () => {
  it("normalizes phones, dedupes per tenant, and imports CSV", async () => {
    const { provider } = await createMigratedTestDb();
    await provider.query(`insert into tenants (id, name, slug) values ($1, $2, $3) /* no-tenant */`, ["tenant_1", "A", "a"]);
    await provider.query(`insert into tenants (id, name, slug) values ($1, $2, $3) /* no-tenant */`, ["tenant_2", "B", "b"]);
    const service = new ContactsService(new SqlContactsRepository(provider), new PermissionService());

    const created = await service.create(ctx(), { phone: "1 (555) 000-1111", name: "Ada" });
    expect(created.ok).toBe(true);
    const dup = await service.create(ctx(), { phone: "+15550001111", name: "Ada 2" });
    expect(dup.ok).toBe(false);

    const other = await service.create(ctx("tenant_2"), { phone: "+15550001111", name: "Other tenant" });
    expect(other.ok).toBe(true);

    const imported = await service.importCsv(ctx(), "phone,name\n15550002222,Grace\n15550001111,Ada Updated");
    expect(imported.ok).toBe(true);
    if (imported.ok) {
      expect(imported.value.created).toBe(1);
      expect(imported.value.updated).toBe(1);
    }
  });
});
