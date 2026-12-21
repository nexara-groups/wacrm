import type { PlatformProvider } from "../platform";

export class RateLimiter {
  private readonly memory = new Map<string, { count: number; resetAt: number }>();

  constructor(private readonly platform: PlatformProvider) {}

  async hit(key: string, limit: number, windowSeconds: number): Promise<{ allowed: boolean; remaining: number }> {
    const now = Date.now();
    try {
      const store = this.platform.kv();
      const raw = await store.get(`rl:${key}`);
      const current = raw ? (JSON.parse(raw) as { count: number; resetAt: number }) : { count: 0, resetAt: now + windowSeconds * 1000 };
      if (current.resetAt < now) {
        current.count = 0;
        current.resetAt = now + windowSeconds * 1000;
      }
      current.count += 1;
      await store.put(`rl:${key}`, JSON.stringify(current), { ttlSeconds: windowSeconds });
      return { allowed: current.count <= limit, remaining: Math.max(0, limit - current.count) };
    } catch {
      const current = this.memory.get(key) ?? { count: 0, resetAt: now + windowSeconds * 1000 };
      if (current.resetAt < now) {
        current.count = 0;
        current.resetAt = now + windowSeconds * 1000;
      }
      current.count += 1;
      this.memory.set(key, current);
      return { allowed: current.count <= limit, remaining: Math.max(0, limit - current.count) };
    }
  }
}
