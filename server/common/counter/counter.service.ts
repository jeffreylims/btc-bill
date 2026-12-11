import { Inject, Injectable, Logger } from '@nestjs/common';
import { and, eq, gte, sql } from 'drizzle-orm';

import { APP_DB } from '@server/database/db.module';
import type { AppDatabase } from '@server/database/db.module';
import { counterEvent } from '@server/database/tables';

/** 计数维度命名空间；一张表区分不同用途的事件流 */
export const CounterNamespace = {
  /** 账单公开限流：按 IP，桶键为 ip:<ip> */
  BillIp: 'rl_bill_ip',
  /** 账单公开限流：按地址，桶键为 addr:<chain>:<address> */
  BillAddress: 'rl_bill_addr',
  /** 浏览器接口限流：按 IP，桶键为 ip:<ip> */
  ExplorerIp: 'rl_explorer_ip',
  /** API key 分钟配额，桶键为 keyId */
  ApiKeyMinute: 'api_key_minute',
  /** 本站被限流 429，桶键为 __all__（总计）或链标识（按链） */
  Site429: 'site_429',
  /** 后台登录触发锁定，桶键为 __all__ */
  LoginLockout: 'login_lockout',
  /** 上游调用样本，桶键为 sourceId，meta 记 { ok, durationMs } */
  UpstreamSample: 'upstream_sample',
  /** 上游返回 429 事件，桶键为 sourceId */
  Upstream429: 'upstream_429',
} as const;

export type CounterNamespace =
  (typeof CounterNamespace)[keyof typeof CounterNamespace];

/** 跨维度的“总计”桶键 */
export const COUNTER_TOTAL_KEY = '__all__';

export interface CounterSample {
  /** 事件发生时刻（毫秒时间戳） */
  at: number;
  /** 记录时附带的结构化信息，可能为 null */
  meta: unknown;
}

/**
 * 通用事件计数服务：把原先留在进程内存的限流、配额、429、锁定、上游样本
 * 统一落到 Postgres 计数表。按 namespace + bucket_key + 时间窗聚合，
 * 重启不清零，多实例共用。
 *
 * 白话：不再用程序里的一个 Map 记账，改成写数据库；程序重启、跑多台机器，
 * 计数都能对上，不会各算各的。
 */
@Injectable()
export class CounterService {
  private readonly logger = new Logger(CounterService.name);

  constructor(@Inject(APP_DB) private readonly db: AppDatabase) {}

  /** 记一笔事件；meta 用于附带样本是否成功、耗时等结构化信息 */
  async record(
    namespace: CounterNamespace,
    bucketKey: string,
    meta: unknown = null,
  ): Promise<void> {
    try {
      await this.db.insert(counterEvent).values({
        namespace,
        bucketKey,
        meta: meta ?? null,
      });
    } catch (error: unknown) {
      // 计数落库失败不阻断主流程；记日志便于排查持久化问题
      this.logger.error(
        `计数写入失败 namespace=${namespace} bucket=${bucketKey}`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }

  /** 时间窗内某桶键的事件数 */
  async count(
    namespace: CounterNamespace,
    bucketKey: string,
    windowMs: number,
    now: number = Date.now(),
  ): Promise<number> {
    const from = new Date(now - windowMs);
    const rows = await this.db
      .select({ value: sql<number>`count(*)::int` })
      .from(counterEvent)
      .where(
        and(
          eq(counterEvent.namespace, namespace),
          eq(counterEvent.bucketKey, bucketKey),
          gte(counterEvent.eventAt, from),
        ),
      );
    return rows[0]?.value ?? 0;
  }

  /** 时间窗内某桶键最早一条事件的时间戳；没有事件返回 null */
  async oldestEventAt(
    namespace: CounterNamespace,
    bucketKey: string,
    windowMs: number,
    now: number = Date.now(),
  ): Promise<number | null> {
    const from = new Date(now - windowMs);
    const rows = await this.db
      .select({ at: counterEvent.eventAt })
      .from(counterEvent)
      .where(
        and(
          eq(counterEvent.namespace, namespace),
          eq(counterEvent.bucketKey, bucketKey),
          gte(counterEvent.eventAt, from),
        ),
      )
      .orderBy(counterEvent.eventAt)
      .limit(1);
    return rows[0] ? rows[0].at.getTime() : null;
  }

  /** 时间窗内按桶键分组的计数：返回 { bucketKey: 次数 } */
  async countGrouped(
    namespace: CounterNamespace,
    windowMs: number,
    now: number = Date.now(),
  ): Promise<Record<string, number>> {
    const from = new Date(now - windowMs);
    const rows = await this.db
      .select({
        bucketKey: counterEvent.bucketKey,
        value: sql<number>`count(*)::int`,
      })
      .from(counterEvent)
      .where(
        and(
          eq(counterEvent.namespace, namespace),
          gte(counterEvent.eventAt, from),
        ),
      )
      .groupBy(counterEvent.bucketKey);
    const result: Record<string, number> = {};
    for (const row of rows) {
      result[row.bucketKey] = row.value;
    }
    return result;
  }

  /** 时间窗内某桶键的样本明细（供成功率、P95 等聚合） */
  async samples(
    namespace: CounterNamespace,
    bucketKey: string,
    windowMs: number,
    now: number = Date.now(),
  ): Promise<CounterSample[]> {
    const from = new Date(now - windowMs);
    const rows = await this.db
      .select({ at: counterEvent.eventAt, meta: counterEvent.meta })
      .from(counterEvent)
      .where(
        and(
          eq(counterEvent.namespace, namespace),
          eq(counterEvent.bucketKey, bucketKey),
          gte(counterEvent.eventAt, from),
        ),
      );
    return rows.map((row) => ({
      at: row.at.getTime(),
      meta: row.meta,
    }));
  }

  /** 删除早于指定时长的旧事件，防止事件表无界增长 */
  async purge(olderThanMs: number, now: number = Date.now()): Promise<number> {
    const cutoff = new Date(now - olderThanMs);
    const deleted = await this.db
      .delete(counterEvent)
      .where(sql`${counterEvent.eventAt} < ${cutoff}`)
      .returning({ id: counterEvent.id });
    return deleted.length;
  }
}
