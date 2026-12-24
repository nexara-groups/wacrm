/**
 * Cloud Platform Layer — abstraction over the runtime/cloud platform.
 */

export interface KVStore {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, opts?: { ttlSeconds?: number }): Promise<void>;
  delete(key: string): Promise<void>;
}

export interface CacheStore {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T, opts?: { ttlSeconds?: number }): Promise<void>;
  delete(key: string): Promise<void>;
}

export interface QueueClient {
  enqueue<T>(message: T, opts?: { queue?: string; delaySeconds?: number }): Promise<void>;
  enqueueBatch<T>(messages: readonly T[], opts?: { queue?: string }): Promise<void>;
}

export type ScheduledHandler = (event: { cron: string; scheduledTime: number }) => Promise<void>;

export interface Scheduler {
  register(cron: string, handler: ScheduledHandler): void;
  handlersFor(cron: string): readonly ScheduledHandler[];
}

export interface PlatformProvider {
  readonly name: string;
  getEnv(key: string): string | undefined;
  requireEnv(key: string): string;
  kv(namespace?: string): KVStore;
  cache(): CacheStore;
  queue(): QueueClient;
  scheduler(): Scheduler;
}
