import { describe, expect, it } from "vitest";
import { D1DatabaseProvider } from "../../src/core/database/providers/d1-database-provider";
import { translatePgPlaceholders } from "../../src/core/database/sql-params";
import { createSqlJsDatabase } from "../../src/core/database/providers/sqljs-database-provider";

describe("SQL placeholder translation", () => {
  it("rewrites $n placeholders to SQLite ? and reorders repeated params", () => {
    const translated = translatePgPlaceholders(
      "select * from waba_connections where tenant_id = $2 and phone_number_id = $1 and tenant_id = $2",
      ["pn_1", "tenant_a"],
    );
    expect(translated.sql).toBe(
      "select * from waba_connections where tenant_id = ? and phone_number_id = ? and tenant_id = ?",
    );
    expect(translated.params).toEqual(["tenant_a", "pn_1", "tenant_a"]);
  });

  it("does not rewrite placeholders inside quoted strings", () => {
    const translated = translatePgPlaceholders("select '$1' as literal, tenant_id from t where id = $1", ["abc"]);
    expect(translated.sql).toBe("select '$1' as literal, tenant_id from t where id = ?");
    expect(translated.params).toEqual(["abc"]);
  });
});

describe("D1DatabaseProvider", () => {
  it("translates positional placeholders before talking to the D1 binding", async () => {
    const prepared: Array<{ sql: string; values: readonly unknown[] }> = [];
    const binding = {
      prepare(sql: string) {
        return {
          bind(...values: unknown[]) {
            const statement = {
              sql,
              values,
              bind() {
                return statement;
              },
              async all() {
                return { results: [], success: true, meta: { changes: 1 } };
              },
            };
            prepared.push(statement);
            return statement;
          },
          async all() {
            return { results: [], success: true };
          },
        };
      },
      async batch(statements: readonly { sql: string }[]) {
        expect(statements).toHaveLength(1);
        return [{ results: [{ id: "ok" }], success: true, meta: { changes: 1 } }];
      },
    };

    const provider = new D1DatabaseProvider({ db: binding as never });
    await provider.query("update profiles set role = $1 where tenant_id = $2", ["admin", "tenant_1"]);
    expect(prepared[0]).toMatchObject({
      sql: "update profiles set role = ? where tenant_id = ?",
      values: ["admin", "tenant_1"],
    });
  });
});

describe("sql.js adapter", () => {
  it("runs tenant-scoped queries in memory", async () => {
    const { provider } = await createSqlJsDatabase();
    await provider.query(`create table demo (id text, tenant_id text)`);
    await provider.query(`insert into demo (id, tenant_id) values ($1, $2)`, ["1", "t1"]);
    const result = await provider.query<{ id: string }>(`select id from demo where tenant_id = $1`, ["t1"]);
    expect(result.rows[0]?.id).toBe("1");
    await provider.dispose();
  });
});
