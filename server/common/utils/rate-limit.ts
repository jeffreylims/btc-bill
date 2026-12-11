/**
 * 进程内滑动窗口限流：单实例生效，多实例部署需换成共享存储（见 DEPLOY.md）。
 * key 只存内存，不落日志，地址类 key 会先做小写归一。
 */

interface Bucket {
  hits: number[];
}

export interface RateLimitDecision {
  allowed: boolean;
  retryAfterSeconds: number;
  remaining: number;
}

/** 键上限，超出时先清一遍过期桶，避免无界增长 */
const MAX_KEYS = 50_000;

export class SlidingWindowLimiter {
  private readonly buckets = new Map<string, Bucket>();

  constructor(
    private readonly windowMs: number,
    private readonly limit: number,
  ) {}

  hit(key: string, now: number = Date.now()): RateLimitDecision {
    const windowStart = now - this.windowMs;
    let bucket = this.buckets.get(key);
    if (!bucket) {
      if (this.buckets.size >= MAX_KEYS) {
        this.sweep(windowStart);
      }
      bucket = { hits: [] };
      this.buckets.set(key, bucket);
    }
    bucket.hits = bucket.hits.filter((at: number) => at > windowStart);

    if (bucket.hits.length >= this.limit) {
      const oldest = bucket.hits[0] ?? now;
      const waitMs = Math.max(this.windowMs - (now - oldest), 1_000);
      return {
        allowed: false,
        retryAfterSeconds: Math.ceil(waitMs / 1_000),
        remaining: 0,
      };
    }

    bucket.hits.push(now);
    return {
      allowed: true,
      retryAfterSeconds: 0,
      remaining: this.limit - bucket.hits.length,
    };
  }

  /** 只读检查，不消耗配额 */
  peek(key: string, now: number = Date.now()): RateLimitDecision {
    const bucket = this.buckets.get(key);
    if (!bucket) {
      return { allowed: true, retryAfterSeconds: 0, remaining: this.limit };
    }
    const windowStart = now - this.windowMs;
    const hits = bucket.hits.filter((at: number) => at > windowStart);
    if (hits.length >= this.limit) {
      const oldest = hits[0] ?? now;
      const waitMs = Math.max(this.windowMs - (now - oldest), 1_000);
      return {
        allowed: false,
        retryAfterSeconds: Math.ceil(waitMs / 1_000),
        remaining: 0,
      };
    }
    return {
      allowed: true,
      retryAfterSeconds: 0,
      remaining: this.limit - hits.length,
    };
  }

  private sweep(windowStart: number): void {
    for (const [key, bucket] of this.buckets) {
      const alive = bucket.hits.some((at: number) => at > windowStart);
      if (!alive) {
        this.buckets.delete(key);
      }
    }
  }
}
