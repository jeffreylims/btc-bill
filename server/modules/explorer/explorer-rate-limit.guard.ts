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
  CounterNamespace,
  CounterService,
} from '@server/common/counter/counter.service';
import { getClientIp } from '@server/common/utils/client-ip';

const MINUTE_MS = 60_000;

/**
 * 浏览器接口限流：同一 IP 每分钟最多 N 次。
 * 计数落 Postgres，重启不清零、多实例共用；只防前端重复打爆上游，不做精细配额。
 */
@Injectable()
export class ExplorerRateLimitGuard implements CanActivate {
  constructor(private readonly counters: CounterService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const response = context.switchToHttp().getResponse<Response>();
    const ip = getClientIp(request) || 'unknown';
    const key = `ip:${ip}`;
    const now = Date.now();

    const hits = await this.counters.count(
      CounterNamespace.ExplorerIp,
      key,
      MINUTE_MS,
      now,
    );
    if (hits >= env.explorer.rateLimitPerMinute) {
      const oldest = await this.counters.oldestEventAt(
        CounterNamespace.ExplorerIp,
        key,
        MINUTE_MS,
        now,
      );
      const retryAfter =
        oldest === null
          ? Math.ceil(MINUTE_MS / 1000)
          : Math.max(1, Math.ceil((oldest + MINUTE_MS - now) / 1000));
      response.setHeader('Retry-After', String(retryAfter));
      throw new HttpException(
        {
          error: {
            code: 'TOO_MANY_REQUESTS',
            message: `刷得太快了：同一网络每分钟最多打开 ${env.explorer.rateLimitPerMinute} 次区块浏览器接口，请 ${Math.max(
              retryAfter,
              1,
            )} 秒后再试。`,
          },
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    await this.counters.record(CounterNamespace.ExplorerIp, key);
    return true;
  }
}
