import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { createSqlJsDatabase, type SqlJsDatabase, type SqlJsDatabaseProvider } from "../../src/core/database/providers/sqljs-database-provider";

export async function createMigratedTestDb(): Promise<{
  db: SqlJsDatabase;
  provider: SqlJsDatabaseProvider;
}> {
  const created = await createSqlJsDatabase();
  const dir = join(process.cwd(), "db/migrations/d1");
  const files = readdirSync(dir)
    .filter((name) => name.endsWith(".sql"))
    .sort();
  for (const file of files) {
    created.db.exec(readFileSync(join(dir, file), "utf8"));
  }
  return created;
}
