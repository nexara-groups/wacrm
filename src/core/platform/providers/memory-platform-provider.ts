import { AppError } from "../../../shared/errors";
import type {
  CacheStore,
  KVStore,
  PlatformProvider,
  QueueClient,
  ScheduledHandler,
  Scheduler,
} from "../platform-provider.interface";

/** In-memory platform used by Vitest and local fallbacks. */
export class MemoryPlatformProvider implements PlatformProvider {
  readonly name = "memory";
  readonly queued: unknown[] = [];
  private readonly kvStore = new Map<string, string>();
  private readonly schedulers = new Map<string, ScheduledHandler[]>();

  constructor(private readonly env: Record<string, string | undefined> = {}) {}

  getEnv(key: string): string | undefined {
    return this.env[key];
  }

  requireEnv(key: string): string {
    const value = this.getEnv(key);
    if (!value) throw AppError.platform(`Missing required environment variable: ${key}`);
    return value;
  }

  kv(): KVStore {
    return {
      get: async (key) => this.kvStore.get(key) ?? null,
      put: async (key, value) => {
        this.kvStore.set(key, value);
      },
      delete: async (key) => {
        this.kvStore.delete(key);
      },
    };
  }

  cache(): CacheStore {
    const store = this.kv();
    return {
      async get<T>(key: string): Promise<T | null> {
        const raw = await store.get(key);
        return raw === null ? null : (JSON.parse(raw) as T);
      },
      async set<T>(key: string, value: T): Promise<void> {
        await store.put(key, JSON.stringify(value));
      },
      delete: (key) => store.delete(key),
    };
  }

  queue(): QueueClient {
    return {
      enqueue: async (message) => {
        this.queued.push(message);
      },
      enqueueBatch: async (messages) => {
        this.queued.push(...messages);
      },
    };
  }

  scheduler(): Scheduler {
    const map = this.schedulers;
    return {
      register(cron: string, handler: ScheduledHandler): void {
        const list = map.get(cron) ?? [];
        list.push(handler);
        map.set(cron, list);
      },
      handlersFor(cron: string): readonly ScheduledHandler[] {
        return map.get(cron) ?? [];
      },
    };
  }
}
