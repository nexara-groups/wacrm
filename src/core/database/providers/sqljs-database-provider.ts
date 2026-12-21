import { AppError } from "../../../shared/errors";
import type {
  AtomicBatchDatabaseProvider,
  BatchQuery,
  QueryResult,
  Row,
  Transaction,
} from "../database-provider.interface";
import { translatePgPlaceholders } from "../sql-params";

interface SqlJsStatement {
  bind(values?: unknown[]): boolean;
  step(): boolean;
  getAsObject(): Record<string, unknown>;
  free(): void;
}

export interface SqlJsDatabase {
  prepare(sql: string): SqlJsStatement;
  run(sql: string, params?: unknown[]): void;
  getRowsModified(): number;
  exec(sql: string): unknown;
  close(): void;
}

/**
 * In-memory SQLite adapter for Vitest. Speaks the same `$1` convention as D1.
 */
export class SqlJsDatabaseProvider implements AtomicBatchDatabaseProvider {
  readonly name = "sqljs";

  constructor(private readonly db: SqlJsDatabase) {}

  async query<T extends Row = Row>(
    sql: string,
    params: readonly unknown[] = [],
  ): Promise<QueryResult<T>> {
    try {
      const translated = translatePgPlaceholders(sql, params);
      const stmt = this.db.prepare(translated.sql);
      stmt.bind(translated.params);
      const rows: T[] = [];
      while (stmt.step()) {
        rows.push(stmt.getAsObject() as T);
      }
      stmt.free();
      const changes = this.db.getRowsModified();
      return {
        rows,
        rowCount: rows.length > 0 ? rows.length : changes,
      };
    } catch (error) {
      throw AppError.database("sql.js query failed", error);
    }
  }

  async batch(queries: readonly BatchQuery[]): Promise<readonly QueryResult[]> {
    const results: QueryResult[] = [];
    this.db.run("BEGIN");
    try {
      for (const query of queries) {
        results.push(await this.query(query.sql, query.params ?? []));
      }
      this.db.run("COMMIT");
      return results;
    } catch (error) {
      this.db.run("ROLLBACK");
      throw error instanceof AppError ? error : AppError.database("sql.js batch failed", error);
    }
  }

  async transaction<T>(work: (tx: Transaction) => Promise<T>): Promise<T> {
    this.db.run("BEGIN");
    try {
      const result = await work(this);
      this.db.run("COMMIT");
      return result;
    } catch (error) {
      this.db.run("ROLLBACK");
      throw error;
    }
  }

  async dispose(): Promise<void> {
    this.db.close();
  }
}

export async function createSqlJsDatabase(): Promise<{
  db: SqlJsDatabase;
  provider: SqlJsDatabaseProvider;
}> {
  const initSqlJs = (await import("sql.js")).default;
  const SQL = await initSqlJs();
  const db = new SQL.Database() as unknown as SqlJsDatabase;
  db.run("PRAGMA foreign_keys = ON");
  return { db, provider: new SqlJsDatabaseProvider(db) };
}
