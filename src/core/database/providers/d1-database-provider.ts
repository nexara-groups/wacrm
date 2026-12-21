import { AppError } from "../../../shared/errors";
import type {
  AtomicBatchDatabaseProvider,
  BatchQuery,
  QueryResult,
  Row,
  Transaction,
} from "../database-provider.interface";
import { translatePgPlaceholders } from "../sql-params";

export interface D1DatabaseBinding {
  prepare(query: string): D1PreparedStatement;
  batch(statements: readonly D1PreparedStatement[]): Promise<readonly D1Result[]>;
}

interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
}

interface D1Result<T = Record<string, unknown>> {
  readonly results: T[];
  readonly success: boolean;
  readonly meta?: { readonly changes?: number };
}

export interface D1DatabaseConfig {
  readonly db: D1DatabaseBinding;
}

/**
 * D1 implementation using `$1` positional parameters translated to SQLite `?`.
 */
export class D1DatabaseProvider implements AtomicBatchDatabaseProvider {
  readonly name = "d1";

  constructor(private readonly config: D1DatabaseConfig) {}

  async query<T extends Row = Row>(
    sql: string,
    params: readonly unknown[] = [],
  ): Promise<QueryResult<T>> {
    try {
      return toQueryResult(await this.prepare(sql, params).all<T>());
    } catch (error) {
      throw AppError.database("D1 query failed", error);
    }
  }

  async batch(queries: readonly BatchQuery[]): Promise<readonly QueryResult[]> {
    if (queries.length === 0) return [];
    try {
      const statements = queries.map(({ sql, params = [] }) => this.prepare(sql, params));
      return (await this.config.db.batch(statements)).map(toQueryResult);
    } catch (error) {
      throw AppError.database("D1 batch failed", error);
    }
  }

  async transaction<T>(work: (tx: Transaction) => Promise<T>): Promise<T> {
    // D1 has no interactive transactions. Run the callback against this
    // provider so repository code can still share a Queryable handle; callers
    // that need atomicity should use batch().
    try {
      return await work(this);
    } catch (error) {
      throw error instanceof AppError ? error : AppError.database("D1 transaction failed", error);
    }
  }

  async dispose(): Promise<void> {
    // D1 is a Workers binding and has no connection pool to close.
  }

  private prepare(sql: string, params: readonly unknown[]): D1PreparedStatement {
    const translated = translatePgPlaceholders(sql, params);
    return this.config.db.prepare(translated.sql).bind(...translated.params);
  }
}

function toQueryResult<T extends Row = Row>(result: D1Result<T>): QueryResult<T> {
  return {
    rows: result.results ?? [],
    rowCount:
      (result.results?.length ?? 0) > 0
        ? result.results.length
        : Number(result.meta?.changes ?? 0),
  };
}
