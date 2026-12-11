import { randomUUID } from 'node:crypto';
import { Logger } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

const logger = new Logger('HTTP');

/** 各链地址形态：只用来识别「这一段是链上地址」，不校验合法性 */
const ADDRESS_PATTERNS: RegExp[] = [
  /^0x[a-fA-F0-9]{40}$/u,
  /^bc1[a-zA-HJ-NP-Z0-9]{8,87}$/u,
  /^[13][1-9A-HJ-NP-Za-km-z]{25,34}$/u,
  /^T[1-9A-HJ-NP-Za-km-z]{33}$/u,
  /^[1-9A-HJ-NP-Za-km-z]{32,44}$/u,
  /^(?:EQ|UQ)[A-Za-z0-9_-]{46,48}$/u,
  /^-?\d{1,3}:[0-9a-fA-F]{64}$/u,
];

const isAddressLike = (value: string): boolean => {
  const candidate = value.trim();
  if (!candidate || candidate.length < 26) {
    return false;
  }
  return ADDRESS_PATTERNS.some((pattern) => pattern.test(candidate));
};

/** 保留前 6 后 4，中间打码；日志里不允许出现完整地址 */
export const maskAddress = (value: string): string => {
  const head = value.slice(0, 6);
  const tail = value.length > 10 ? value.slice(-4) : '';
  return `${head}***${tail}`;
};

/**
 * 错误摘要：只取错误名与消息，不打完整堆栈。
 * 堆栈里可能带 SQL 绑定参数（含完整地址），整段落日志会泄露。
 * 这里再剥掉 message 里的 `params:` 绑定参数行，并对残留地址形态打码。
 */
export const errorSummary = (error: unknown): string => {
  const raw = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  // SQL 错误的绑定参数通常以 `params:` 开头单独成行，整段丢弃
  const withoutParams = raw.split(/\n\s*params:/u)[0] ?? raw;
  return withoutParams.replace(/0x[a-fA-F0-9]{40}|bc1[a-zA-HJ-NP-Z0-9]{8,87}|[13][1-9A-HJ-NP-Za-km-z]{25,34}|T[1-9A-HJ-NP-Za-km-z]{33}|EQ|UQ[A-Za-z0-9_-]{46,48}/gu, (hit) => maskAddress(hit));
};

const maskSegment = (segment: string): string => {
  const decoded = ((): string => {
    try {
      return decodeURIComponent(segment);
    } catch {
      return segment;
    }
  })();
  return isAddressLike(decoded) ? maskAddress(decoded) : segment;
};

/** 路径按段、query 按值分别判断，命中地址形态才掩码 */
export const maskUrl = (url: string): string => {
  const [pathPart, queryPart] = url.split('?');
  const maskedPath = pathPart.split('/').map(maskSegment).join('/');
  if (!queryPart) {
    return maskedPath;
  }
  const maskedQuery = queryPart
    .split('&')
    .map((pair: string): string => {
      const separatorIndex = pair.indexOf('=');
      if (separatorIndex < 0) {
        return pair;
      }
      const key = pair.slice(0, separatorIndex);
      const value = pair.slice(separatorIndex + 1);
      return `${key}=${maskSegment(value)}`;
    })
    .join('&');
  return `${maskedPath}?${maskedQuery}`;
};

const readTraceId = (req: Request): string => {
  const incoming = req.headers['x-request-id'];
  const value = Array.isArray(incoming) ? incoming[0] : incoming;
  if (typeof value === 'string' && value.trim()) {
    return value.trim();
  }
  return randomUUID().replace(/-/gu, '');
};

/**
 * 请求日志：只记 traceId、方法、掩码后的路径（含 query）与耗时，
 * 不记请求体、身份头、IP 与完整地址。
 */
export const requestLogMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction,
): void => {
  const traceId = readTraceId(req);
  res.setHeader('x-request-id', traceId);
  const startedAt = process.hrtime.bigint();

  res.on('finish', (): void => {
    const durationMs = Number(process.hrtime.bigint() - startedAt) / 1e6;
    const url = req.originalUrl || req.url || '/';
    logger.log(
      `traceId=${traceId} method=${req.method} path=${maskUrl(url)} durationMs=${durationMs.toFixed(1)}`,
    );
  });

  next();
};
