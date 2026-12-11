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
import {
  SITE_RATE_LIMIT_COUNTER,
  runtimeCounters,
} from '@server/common/utils/runtime-counters';

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;

const ipLimiter = new SlidingWindowLimiter(
  MINUTE_MS,
  env.rateLimit.ipPerMinute,
);
const addressLimiter = new SlidingWindowLimiter(
  HOUR_MS,
  env.rateLimit.addressPerHour,
);

const normalizeAddressKey = (raw: string): string =>
  raw.trim().toLowerCase();

const formatWait = (retryAfterSeconds: number): string => {
  if (retryAfterSeconds <= 60) {
    return `${Math.max(retryAfterSeconds, 1)} 秒`;
  }
  return `${Math.ceil(retryAfterSeconds / 60)} 分钟`;
};

const reject = (
  response: Response,
  retryAfterSeconds: number,
  message: string,
  chain: string,
): never => {
  // 监控告警用：本站限流 429 记一笔，按链计数（选源之前触发，不归属具体源）
  runtimeCounters.record(SITE_RATE_LIMIT_COUNTER);
  if (chain) {
    runtimeCounters.record(`${SITE_RATE_LIMIT_COUNTER}:${chain}`);
  }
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
};

/** 前台账单查询限流：同 IP 每分钟 N 次、同地址每小时 M 次；后台接口不挂这个守卫 */
@Injectable()
export class BillRateLimitGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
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
    const ipPeek = ipLimiter.peek(ipKey);
    if (!ipPeek.allowed) {
      return reject(
        response,
        ipPeek.retryAfterSeconds,
        `查询太频繁了：同一网络每分钟最多查 ${env.rateLimit.ipPerMinute} 次，请 ${formatWait(ipPeek.retryAfterSeconds)}后再试。`,
        chain,
      );
    }

    const addressPeek = addressLimiter.peek(addressKey);
    if (!addressPeek.allowed) {
      return reject(
        response,
        addressPeek.retryAfterSeconds,
        `这个地址查得太频繁了：同一地址每小时最多查 ${env.rateLimit.addressPerHour} 次，请 ${formatWait(addressPeek.retryAfterSeconds)}后再试。`,
        chain,
      );
    }

    ipLimiter.hit(ipKey);
    addressLimiter.hit(addressKey);
    return true;
  }
}
