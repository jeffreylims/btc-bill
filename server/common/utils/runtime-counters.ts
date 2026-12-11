/**
 * 进程内事件计数器：只记时间戳，供监控告警按窗口取数。
 * 多实例部署各自计数，不做聚合（与上游健康统计口径一致）。
 */

export const SITE_RATE_LIMIT_COUNTER = 'site_rate_limit';
export const LOGIN_LOCKOUT_COUNTER = 'admin_login_lockout';

/** 单计数器保留的事件上限，超出丢最早的，防止内存无界增长 */
const MAX_EVENTS = 5_000;

class RuntimeCounters {
  private readonly events = new Map<string, number[]>();

  record(name: string, at: number = Date.now()): void {
    const list = this.events.get(name);
    if (!list) {
      this.events.set(name, [at]);
      return;
    }
    list.push(at);
    if (list.length > MAX_EVENTS) {
      list.splice(0, list.length - MAX_EVENTS);
    }
  }

  /** 窗口内事件数 */
  count(name: string, windowMs: number, now: number = Date.now()): number {
    const list = this.events.get(name);
    if (!list) {
      return 0;
    }
    const from = now - windowMs;
    return list.filter((at: number) => at > from).length;
  }

  /** 窗口内按后缀分组的计数，如 site_rate_limit:btc */
  countBySuffix(
    name: string,
    windowMs: number,
    now: number = Date.now(),
  ): Record<string, number> {
    const prefix = `${name}:`;
    const result: Record<string, number> = {};
    const from = now - windowMs;
    for (const [key, list] of this.events) {
      if (!key.startsWith(prefix)) {
        continue;
      }
      const suffix = key.slice(prefix.length);
      if (!suffix) {
        continue;
      }
      const hits = list.filter((at: number) => at > from).length;
      if (hits > 0) {
        result[suffix] = hits;
      }
    }
    return result;
  }
}

export const runtimeCounters = new RuntimeCounters();
