import type { CookieOptions } from 'express';

export const ADMIN_SESSION_COOKIE = 'btc_admin_session';
export const ADMIN_SESSION_TTL_MS = 12 * 60 * 60 * 1000;

/**
 * 会话 Cookie 不放 Path=/admin：后台接口在 /api/admin 前缀下，
 * 页面在 /app/<appId>/admin 下，只有 Path=/ 能同时覆盖两者，
 * 否则登录后浏览器不会把 Cookie 带给后台接口。
 */
export const ADMIN_COOKIE_OPTIONS: CookieOptions = {
  httpOnly: true,
  sameSite: 'strict',
  secure: process.env.NODE_ENV === 'production',
  path: '/',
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
