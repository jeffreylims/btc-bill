import {
  HttpException,
  HttpStatus,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import type { Request, Response } from 'express';

import { env } from '@server/common/config/env';
import { getClientIp } from '@server/common/utils/client-ip';
import { SlidingWindowLimiter } from '@server/common/utils/rate-limit';

const MINUTE_MS = 60_000;

/**
 * 浏览器接口限流：同一 IP 每分钟最多 N 次，复用账单限流同一套滑窗实现。
 * 计数在进程内存，重启清零；只防前端重复打爆上游，不做精细配额。
 */
@Injectable()
export class ExplorerRateLimitGuard implements CanActivate {
  private readonly limiter = new SlidingWindowLimiter(
    MINUTE_MS,
    env.explorer.rateLimitPerMinute,
  );

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const response = context.switchToHttp().getResponse<Response>();
    const ip = getClientIp(request) || 'unknown';
    const key = `explorer:${ip}`;

    const decision = this.limiter.peek(key);
    if (!decision.allowed) {
      response.setHeader('Retry-After', String(decision.retryAfterSeconds));
      throw new HttpException(
        {
          error: {
            code: 'TOO_MANY_REQUESTS',
            message: `刷得太快了：同一网络每分钟最多打开 ${env.explorer.rateLimitPerMinute} 次区块浏览器接口，请 ${Math.max(
              decision.retryAfterSeconds,
              1,
            )} 秒后再试。`,
          },
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    this.limiter.hit(key);
    return true;
  }
}
