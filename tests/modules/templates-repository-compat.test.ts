import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createSqlJsDatabase } from "../../src/core/database/providers/sqljs-database-provider";
import { SqlTemplatesRepository } from "../../src/modules/templates/infrastructure/sql-templates-repository";

describe("SqlTemplatesRepository migration compatibility", () => {
  it("still lists and upserts templates before rejection_reason exists", async () => {
    const created = await createSqlJsDatabase();
    const dir = join(process.cwd(), "db/migrations/d1");
    for (const file of readdirSync(dir).filter((name) => name.endsWith(".sql") && name < "0007").sort()) {
      created.db.exec(readFileSync(join(dir, file), "utf8"));
    }
    await created.provider.query(`insert into tenants (id, name, slug) values ($1, $2, $3) /* no-tenant */`, [
      "tenant_1",
      "A",
      "a",
    ]);
    const repo = new SqlTemplatesRepository(created.provider);
    const saved = await repo.upsert(
      { tenantId: "tenant_1" },
      {
        id: "tpl_1",
        tenantId: "tenant_1",
        name: "hello_world",
        category: "UTILITY",
        language: "en_US",
        headerType: null,
        headerContent: null,
        bodyText: "Hello",
        footerText: null,
        buttonsJson: null,
        status: "REJECTED",
        metaTemplateId: "mt1",
        rejectionReason: "SCAM",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    );
    expect(saved.name).toBe("hello_world");
    expect(saved.rejectionReason).toBeNull();
    await repo.updateStatusByName({ tenantId: "tenant_1" }, "hello_world", "en_US", "REJECTED", "mt1", "SCAM");
    const listed = await repo.list({ tenantId: "tenant_1" });
    expect(listed).toHaveLength(1);
    created.db.close();
  });
});
