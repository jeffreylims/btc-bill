import { Global, Logger, Module } from '@nestjs/common';
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';

import * as tables from './tables';

export const APP_DB = 'APP_DB';

export type AppDatabase = PostgresJsDatabase<typeof tables>;

const logger = new Logger('DatabaseModule');

/** 连接串只取 DATABASE_URL；缺失则直接报错，不回退任何平台注入变量。 */
export function resolveDatabaseUrl(): string {
  const url = process.env.DATABASE_URL?.trim() || '';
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
