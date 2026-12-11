import type { Request } from 'express';

const IPV4_MAPPED_PREFIX = '::ffff:';

/**
 * 取可信客户端 IP。
 * 不再自己解析 X-Forwarded-For 首段（客户端可伪造）；
 * 信任哪一跳由 Express 的 `trust proxy` 配置（环境变量 TRUST_PROXY）决定，
 * `request.ip` 已是按可信代理层数解析出的地址。
 */
export function getClientIp(request: Request): string {
  const candidate =
    request.ip || request.socket?.remoteAddress || '';
  return candidate.trim();
}

/** 掩码成 1.2.x.x 形式：只保留 IPv4 前两段，IPv6 保留前两组 */
export function maskIp(rawIp: string): string {
  const value = rawIp.trim();
  if (!value) {
    return '';
  }
  const normalized = value.startsWith(IPV4_MAPPED_PREFIX)
    ? value.slice(IPV4_MAPPED_PREFIX.length)
    : value;
  if (normalized.includes(':')) {
    const groups = normalized.split(':').filter((group) => group !== '');
    if (groups.length === 0) {
      return '';
    }
    const head = groups.slice(0, 2).join(':');
    return `${head}:x:x`;
  }
  const parts = normalized.split('.');
  if (parts.length !== 4) {
    return '';
  }
  return `${parts[0]}.${parts[1]}.x.x`;
}
