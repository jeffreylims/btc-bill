import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { env } from './common/config/env';
import { injectIsolationCheck } from './common/host-routing/cookie-isolation-check';
import { createHostIsolationMiddleware } from './common/host-routing/host-isolation';
import { requestLogMiddleware } from './common/middleware/request-log.middleware';
import { securityHeadersMiddleware } from './common/middleware/security-headers.middleware';
import { AppSelfHostModule } from './app.selfhost.module';

const logger = new Logger('Bootstrap');

/** 入口文件：容器内构建后是 index.html，本地自建构建产物是 index.selfhost.html */
function resolveIndexFile(dir: string): string | null {
  const candidates = ['index.html', 'index.selfhost.html'];
  const found = candidates.find((name) => existsSync(join(dir, name)));
  return found ? join(dir, found) : null;
}

/** 前端产物目录：dist/server/main.selfhost.js 对应 dist/client */
function resolveClientDir(): string {
  // 产物目录不在默认位置（或需要挂载外部静态卷）时用环境变量指定
  const explicitDir = process.env.CLIENT_DIST_DIR?.trim();
  if (explicitDir) {
    return join(process.cwd(), explicitDir);
  }
  const candidates = [
    join(__dirname, '../client'),
    join(__dirname, '../../dist/client'),
    join(process.cwd(), 'dist/client'),
  ];
  return candidates.find((dir) => resolveIndexFile(dir)) ?? candidates[0];
}

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppSelfHostModule, {
    // production 只保留 log / warn / error，调试日志（debug / verbose）不输出
    logger: env.logLevels,
  });
  const host = process.env.SERVER_HOST || '0.0.0.0';
  const port = Number(process.env.SERVER_PORT || '3000');

  // nginx 反代后取真实客户端 IP；查询记录只落掩码 IP
  const trustProxy = Number(process.env.TRUST_PROXY ?? 1);
  app.set('trust proxy', Number.isFinite(trustProxy) ? trustProxy : 1);

  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      transformOptions: { enableImplicitConversion: true },
      whitelist: true,
      forbidUnknownValues: true,
    }),
  );

  // 同源部署默认不开 CORS；前后端分域时才用 CORS_ORIGIN 显式放开
  const corsOrigin = process.env.CORS_ORIGIN?.trim();
  if (corsOrigin) {
    app.enableCors({
      origin: corsOrigin.split(',').map((item) => item.trim()),
      credentials: true,
    });
  }

  app.useBodyParser('json', { limit: process.env.BODY_SIZE_LIMIT || '1mb' });
  app.useBodyParser('urlencoded', {
    limit: process.env.BODY_SIZE_LIMIT || '1mb',
    extended: true,
  });

  // 请求日志：traceId + 方法 + 掩码路径 + 耗时，最先挂载以便覆盖全部请求
  app.use(requestLogMiddleware);

  // 基础安全响应头：防点击劫持 / MIME 嗅探 / 资源来源与嵌套限制
  app.use(securityHeadersMiddleware);

  // Host 分流：主站域不暴露后台页面与后台接口，必须先于控制器路由注册
  app.use(createHostIsolationMiddleware());

  const clientDir = resolveClientDir();
  const indexFile = resolveIndexFile(clientDir);
  if (indexFile) {
    const assetsDir = join(clientDir, 'assets');
    if (existsSync(assetsDir)) {
      app.useStaticAssets(assetsDir, {
        prefix: '/assets/',
        maxAge: '365d',
        immutable: true,
      });
    }
    app.useStaticAssets(clientDir, { index: false, maxAge: '1h' });
    const server = app.getHttpAdapter().getInstance();
    // index.html 只在首次页面请求时读一次，主站版本额外带隔离自检脚本
    let indexHtml: string | null = null;
    let indexWithCheck: string | null = null;
    const loadIndex = (): { plain: string; withCheck: string } => {
      if (!indexHtml || !indexWithCheck) {
        indexHtml = readFileSync(indexFile, 'utf8');
        indexWithCheck = injectIsolationCheck(indexHtml);
      }
      return { plain: indexHtml, withCheck: indexWithCheck };
    };
    // SPA 兜底：非 /api、/openapi 的页面请求一律回 index.html
    server.use((req: Request, res: Response, next: NextFunction) => {
      const path = req.path;
      const host = (req.headers.host ?? '').toLowerCase().replace(/:\d+$/u, '');
      const isBackend =
        path.startsWith('/api') || path.startsWith('/openapi');
      // 带扩展名的路径（robots.txt、sitemap.xml、静态文件）交给服务端路由，不进 SPA 兜底
      const hasExtension = /\.[a-zA-Z0-9]+$/.test(path);
      if (
        isBackend ||
        hasExtension ||
        (req.method !== 'GET' && req.method !== 'HEAD')
      ) {
        next();
        return;
      }
      res.setHeader('Cache-Control', 'no-cache');
      // 分享页不收录：页面响应头带 noindex（平台预览由前端 meta 标签补充）
      if (path.startsWith('/share/')) {
        res.setHeader('X-Robots-Tag', 'noindex');
      }
      const shell = loadIndex();
      // 只有启用 Host 隔离时，主站页面才注入「读不到后台会话 Cookie」的自检脚本；
      // 后台子域不注入，未隔离（本地/预览同域）时也不注入，避免误判
      const onAdminHost = env.hostIsolationEnabled && host === env.adminHost;
      const injectCheck = env.hostIsolationEnabled && !onAdminHost;
      res.type('text/html; charset=utf-8').send(
        injectCheck ? shell.withCheck : shell.plain,
      );
    });
  } else {
    logger.warn(`未找到前端产物目录：${clientDir}，当前仅提供 API`);
  }

  app.enableShutdownHooks();
  await app.listen(port, host);
  logger.log(`服务已启动：http://${host}:${port}（${env.appEnv}）`);
  logger.log(`静态目录：${clientDir}`);
}

void bootstrap().catch((error: unknown) => {
  const detail =
    error instanceof Error ? error.stack ?? error.message : String(error);
  logger.error(`启动失败：${detail}`);
  process.exitCode = 1;
});
