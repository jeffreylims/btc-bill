import type { CookieOptions } from 'express';

import { env } from '@server/common/config/env';

export const ADMIN_SESSION_COOKIE = 'btc_admin_session';
export const ADMIN_SESSION_TTL_MS = 12 * 60 * 60 * 1000;

/**
 * 会话 Cookie 不放 Path=/admin：后台接口在 /api/admin 前缀下，
 * 页面在 /app/<appId>/admin 下，只有 Path=/ 能同时覆盖两者，
 * 否则登录后浏览器不会把 Cookie 带给后台接口。
 *
 * Domain 收窄到后台子域（ADMIN_COOKIE_DOMAIN，缺省取 ADMIN_BASE_URL 的 host）：
 * 浏览器只把这条 Cookie 发给 admin 子域，主站域读不到、也发不出去。
 * 未配置后台子域时不下发 Domain，行为与同域部署一致。
 */
export const ADMIN_COOKIE_DOMAIN = env.adminCookieDomain;

export const ADMIN_COOKIE_OPTIONS: CookieOptions = {
  httpOnly: true,
  sameSite: 'strict',
  secure: env.isProduction,
  path: '/',
  ...(ADMIN_COOKIE_DOMAIN ? { domain: ADMIN_COOKIE_DOMAIN } : {}),
};

export function readCookie(
  cookieHeader: string | undefined,
  name: string,
): string | undefined {
  if (!cookieHeader) {
    return undefined;
  }
  const prefix = `${name}=`;
  for (const part of cookieHeader.split(';')) {
    const item = part.trim();
    if (item.startsWith(prefix)) {
      return decodeURIComponent(item.slice(prefix.length));
    }
  }
  return undefined;
}
