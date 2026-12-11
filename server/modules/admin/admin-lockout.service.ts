import {
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { createHash } from 'crypto';

import { adminLoginAttempt } from '@server/database/tables';
import {
  COUNTER_TOTAL_KEY,
  CounterNamespace,
  CounterService,
} from '@server/common/counter/counter.service';
import { APP_DB } from '@server/database/db.module';
import type { AppDatabase } from '@server/database/db.module';
import { errorSummary } from '@server/common/middleware/request-log.middleware';

export const MAX_LOGIN_FAILURES = 5;
export const LOGIN_LOCK_MS = 15 * 60 * 1000;

export type LoginAttemptScope = 'username' | 'ip';

interface AttemptKey {
  scope: LoginAttemptScope;
  key: string;
}

@Injectable()
export class AdminLockoutService {
  private readonly logger = new Logger(AdminLockoutService.name);

  constructor(
    @Inject(APP_DB) private readonly db: AppDatabase,
    private readonly counters: CounterService,
  ) {}

  /** 锁定期内直接拒绝，不再比对口令 */
  async assertNotLocked(username: string, rawIp: string): Promise<void> {
    const keys = this.buildKeys(username, rawIp);
    try {
      const rows = await this.db
        .select({
          scope: adminLoginAttempt.scope,
          attemptKey: adminLoginAttempt.attemptKey,
          failCount: adminLoginAttempt.failCount,
          lockedUntil: adminLoginAttempt.lockedUntil,
        })
        .from(adminLoginAttempt)
        .where(
          inArray(
            adminLoginAttempt.attemptKey,
            keys.map((item: AttemptKey) => item.key),
          ),
        );
      const now = Date.now();
      for (const row of rows) {
        const lockedUntil = row.lockedUntil?.getTime() ?? 0;
        if (lockedUntil > now) {
          throw this.lockedError();
        }
        if (row.lockedUntil && lockedUntil <= now && row.failCount > 0) {
          await this.db
            .update(adminLoginAttempt)
            .set({
              failCount: 0,
              lockedUntil: null,
              updatedAt: new Date(),
            })
            .where(
              and(
                eq(adminLoginAttempt.scope, row.scope),
                eq(adminLoginAttempt.attemptKey, row.attemptKey),
              ),
            );
        }
      }
    } catch (error: unknown) {
      if (error instanceof HttpException) {
        throw error;
      }
      this.logger.error(`读取登录失败计数失败 ${errorSummary(error)}`);
      // 安全敏感路径：计数不可用时保守拒绝（fail-closed），不再继续比对口令
      throw new ServiceUnavailableException({
        error: {
          code: 'LOGIN_UNAVAILABLE',
          message: '登录服务暂时不可用，请稍后再试',
        },
      });
    }
  }

  async registerFailure(username: string, rawIp: string): Promise<void> {
    const keys = this.buildKeys(username, rawIp);
    for (const item of keys) {
      try {
        const rows = await this.db
          .insert(adminLoginAttempt)
          .values({
            scope: item.scope,
            attemptKey: item.key,
            failCount: 1,
            lastFailedAt: new Date(),
          })
          .onConflictDoUpdate({
            target: [
              adminLoginAttempt.scope,
              adminLoginAttempt.attemptKey,
            ],
            set: {
              failCount: sql`${adminLoginAttempt.failCount} + 1`,
              lockedUntil: sql`CASE WHEN ${adminLoginAttempt.failCount} + 1 >= ${MAX_LOGIN_FAILURES} THEN now() + interval '15 minutes' ELSE ${adminLoginAttempt.lockedUntil} END`,
              lastFailedAt: new Date(),
              updatedAt: new Date(),
            },
          })
          .returning({ failCount: adminLoginAttempt.failCount });
        // 只有刚好跨过阈值那一次记一次锁定，供监控告警统计
        if (
          item.scope === 'username' &&
          rows[0]?.failCount === MAX_LOGIN_FAILURES
        ) {
          await this.counters.record(
            CounterNamespace.LoginLockout,
            COUNTER_TOTAL_KEY,
          );
        }
      } catch (error: unknown) {
        this.logger.error(`写入登录失败计数失败 ${errorSummary(error)}`);
        // 计数写不进去等于这次失败没被记录，保守拒绝，不让暴力猜解绕过锁定累积
        throw new ServiceUnavailableException({
          error: {
            code: 'LOGIN_UNAVAILABLE',
            message: '登录服务暂时不可用，请稍后再试',
          },
        });
      }
    }
  }

  async clearFailures(username: string, rawIp: string): Promise<void> {
    const keys = this.buildKeys(username, rawIp);
    try {
      await this.db
        .delete(adminLoginAttempt)
        .where(
          inArray(
            adminLoginAttempt.attemptKey,
            keys.map((item: AttemptKey) => item.key),
          ),
        );
    } catch (error: unknown) {
      this.logger.error(`清理登录失败计数失败 ${errorSummary(error)}`);
    }
  }

  lockedError(): HttpException {
    return new HttpException(
      {
        error: {
          code: 'LOGIN_LOCKED',
          message: '尝试次数过多，该账号或网络已临时锁定，请 15 分钟后再试',
        },
      },
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }

  private buildKeys(username: string, rawIp: string): AttemptKey[] {
    const normalizedName = username.trim().toLowerCase();
    const ipKey = rawIp.trim()
      ? createHash('sha256').update(rawIp.trim()).digest('hex')
      : 'none';
    return [
      { scope: 'username', key: normalizedName.slice(0, 120) },
      { scope: 'ip', key: `ip:${ipKey}` },
    ];
  }
}
