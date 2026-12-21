import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { createSqlJsDatabase, type SqlJsDatabaseProvider } from "../core/database/providers/sqljs-database-provider";

let localDb: SqlJsDatabaseProvider | null = null;

export async function getLocalSqlJsDatabase(): Promise<SqlJsDatabaseProvider> {
  if (localDb) return localDb;
  const { db, provider } = await createSqlJsDatabase();
  const dir = join(process.cwd(), "db/migrations/d1");
  const files = readdirSync(dir)
    .filter((name) => name.endsWith(".sql"))
    .sort();
  for (const file of files) {
    db.exec(readFileSync(join(dir, file), "utf8"));
  }
  localDb = provider;
  return provider;
}
