import { Global, Logger, Module } from '@nestjs/common';
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
// postgres 由平台运行时预装、镜像内随 node_modules 打包，平台禁止把它写进 dependencies
// oxlint-disable-next-line import-js/no-extraneous-dependencies
import postgres from 'postgres';

import * as tables from './tables';

export const APP_DB = 'APP_DB';

export type AppDatabase = PostgresJsDatabase<typeof tables>;

const logger = new Logger('DatabaseModule');

/**
 * 自建部署优先读 DATABASE_URL；沙箱预览环境平台仍把连接串注入为
 * SUDA_DATABASE_URL，作为兜底，避免本地调试必须手填。
 */
export function resolveDatabaseUrl(): string {
  const url =
    process.env.DATABASE_URL?.trim() ||
    process.env.SUDA_DATABASE_URL?.trim() ||
    '';
  if (!url) {
    throw new Error(
      'DATABASE_URL 未配置：请在 .env 中提供 PostgreSQL 连接串，例如 postgres://user:pass@postgres:5432/chain_bill',
    );
  }
  return url;
}

@Global()
@Module({
  providers: [
    {
      provide: APP_DB,
      useFactory: (): AppDatabase => {
        const url = resolveDatabaseUrl();
        const maskedUrl = url.replace(/:\/\/([^:]+):[^@]+@/u, '://$1:***@');
        logger.log(`已创建 PostgreSQL 连接：${maskedUrl}`);
        const maxConnections = Number(process.env.DB_POOL_MAX ?? 10);
        const client = postgres(url, {
          max: Number.isFinite(maxConnections) && maxConnections > 0
            ? maxConnections
            : 10,
          idle_timeout: 20,
          connect_timeout: 10,
          onnotice: () => undefined,
        });
        return drizzle(client, { schema: tables });
      },
    },
  ],
  exports: [APP_DB],
})
export class DatabaseModule {}
