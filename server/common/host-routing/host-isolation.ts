import type { NextFunction, Request, Response } from 'express';

import { env } from '@server/common/config/env';

/** 取请求 Host（已去端口、转小写）；反向代理保留原始 Host 时值即为外部域名 */
export const normalizeHost = (raw: string | undefined): string =>
  (raw ?? '')
    .split(',')[0]
    ?.trim()
    .toLowerCase()
    .replace(/:\d+$/u, '') ?? '';

/** 后台专属路径：后台页面与后台接口都算 */
export const isAdminPath = (path: string): boolean =>
  path === '/admin' ||
  path.startsWith('/admin/') ||
  path === '/api/admin' ||
  path.startsWith('/api/admin/') ||
  path === '/openapi/admin' ||
  path.startsWith('/openapi/admin/');

const sendNotFound = (request: Request, response: Response): void => {
  response.status(404);
  response.setHeader('Cache-Control', 'no-store');
  if (request.path.startsWith('/api') || request.path.startsWith('/openapi')) {
    response.type('application/json').send(
      JSON.stringify({
        error: {
          code: 'NOT_FOUND',
          message: '接口不存在',
          httpStatus: 404,
        },
      }),
    );
    return;
  }
  response.type('text/plain; charset=utf-8').send('Not Found');
};

/**
 * 按 Host 分流：后台页面与后台接口只在后台子域响应。
 * 未配置后台子域（本地 / 平台预览）时不启用，行为与原来一致。
 */
export const createHostIsolationMiddleware =
  () =>
  (request: Request, response: Response, next: NextFunction): void => {
    if (!env.hostIsolationEnabled) {
      next();
      return;
    }

    const host = normalizeHost(request.headers.host);
    const onAdminHost = host === env.adminHost;

    if (!onAdminHost && isAdminPath(request.path)) {
      // 主站域不暴露后台页面，也不回后台接口与前台壳
      sendNotFound(request, response);
      return;
    }

    if (onAdminHost && (request.path === '/' || request.path === '')) {
      // 后台子域根路径没有对应页面，直接去登录页
      response.redirect(302, '/admin/login');
      return;
    }

    next();
  };
