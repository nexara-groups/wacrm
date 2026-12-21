export type Row = Record<string, unknown>;

export interface QueryResult<T extends Row = Row> {
  readonly rows: readonly T[];
  readonly rowCount: number;
}

export interface BatchQuery {
  readonly sql: string;
  readonly params?: readonly unknown[];
}

export interface Queryable {
  query<T extends Row = Row>(sql: string, params?: readonly unknown[]): Promise<QueryResult<T>>;
}

export interface Transaction extends Queryable {}

export interface DatabaseProvider extends Queryable {
  readonly name: string;
  transaction<T>(work: (tx: Transaction) => Promise<T>): Promise<T>;
  dispose(): Promise<void>;
}

export interface AtomicBatchDatabaseProvider extends DatabaseProvider {
  batch(queries: readonly BatchQuery[]): Promise<readonly QueryResult[]>;
}
