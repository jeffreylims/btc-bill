import {
  HttpException,
  HttpStatus,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import type { Request, Response } from 'express';

import { env } from '@server/common/config/env';
import {
  COUNTER_TOTAL_KEY,
  CounterNamespace,
  CounterService,
} from '@server/common/counter/counter.service';
import { getClientIp } from '@server/common/utils/client-ip';

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;

const normalizeAddressKey = (raw: string): string =>
  raw.trim().toLowerCase();

const formatWait = (retryAfterSeconds: number): string => {
  if (retryAfterSeconds <= 60) {
    return `${Math.max(retryAfterSeconds, 1)} 秒`;
  }
  return `${Math.ceil(retryAfterSeconds / 60)} 分钟`;
};

/** 按最早事件推算还要等多少秒（滑动窗口剩余时间），下限 1 秒 */
const waitSeconds = (oldestAt: number | null, windowMs: number, now: number): number => {
  if (oldestAt === null) {
    return Math.ceil(windowMs / 1000);
  }
  return Math.max(1, Math.ceil((oldestAt + windowMs - now) / 1000));
};

/** 前台账单查询限流：同 IP 每分钟 N 次、同地址每小时 M 次；计数落 Postgres，重启不清零 */
@Injectable()
export class BillRateLimitGuard implements CanActivate {
  constructor(private readonly counters: CounterService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (!env.rateLimit.enabled) {
      return true;
    }
    const request = context.switchToHttp().getRequest<
      Request & { apiKey?: { id: string } }
    >();
    const response = context.switchToHttp().getResponse<Response>();

    // 已经由 ApiKeyGuard 认证并计入该 key 配额，不再重复占公开限流额度
    if (request.apiKey) {
      return true;
    }

    const ip = getClientIp(request) || 'unknown';
    // 账单查询的 chain/address 在路由参数里；生成分享接口放在请求体里
    const body = (request.body ?? {}) as Record<string, unknown>;
    const chain = String(request.params?.chain ?? body.chain ?? '').toLowerCase();
    const address = normalizeAddressKey(
      String(request.params?.address ?? body.address ?? ''),
    );
    const addressKey = `addr:${chain}:${address}`;
    const ipKey = `ip:${ip}`;
    const now = Date.now();

    const ipHits = await this.counters.count(
      CounterNamespace.BillIp,
      ipKey,
      MINUTE_MS,
      now,
    );
    if (ipHits >= env.rateLimit.ipPerMinute) {
      const oldest = await this.counters.oldestEventAt(
        CounterNamespace.BillIp,
        ipKey,
        MINUTE_MS,
        now,
      );
      const retryAfter = waitSeconds(oldest, MINUTE_MS, now);
      await this.recordSite429(chain);
      this.reject(
        response,
        retryAfter,
        `查询太频繁了：同一网络每分钟最多查 ${env.rateLimit.ipPerMinute} 次，请 ${formatWait(retryAfter)}后再试。`,
      );
    }

    const addrHits = await this.counters.count(
      CounterNamespace.BillAddress,
      addressKey,
      HOUR_MS,
      now,
    );
    if (addrHits >= env.rateLimit.addressPerHour) {
      const oldest = await this.counters.oldestEventAt(
        CounterNamespace.BillAddress,
        addressKey,
        HOUR_MS,
        now,
      );
      const retryAfter = waitSeconds(oldest, HOUR_MS, now);
      await this.recordSite429(chain);
      this.reject(
        response,
        retryAfter,
        `这个地址查得太频繁了：同一地址每小时最多查 ${env.rateLimit.addressPerHour} 次，请 ${formatWait(retryAfter)}后再试。`,
      );
    }

    await this.counters.record(CounterNamespace.BillIp, ipKey);
    await this.counters.record(CounterNamespace.BillAddress, addressKey);
    return true;
  }

  /** 监控告警用：本站限流 429 记一笔，按链计数（选源之前触发，不归属具体源） */
  private async recordSite429(chain: string): Promise<void> {
    await this.counters.record(CounterNamespace.Site429, COUNTER_TOTAL_KEY);
    if (chain) {
      await this.counters.record(CounterNamespace.Site429, chain);
    }
  }

  private reject(
    response: Response,
    retryAfterSeconds: number,
    message: string,
  ): never {
    response.setHeader('Retry-After', String(retryAfterSeconds));
    throw new HttpException(
      {
        error: {
          code: 'TOO_MANY_REQUESTS',
          message,
        },
      },
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}
