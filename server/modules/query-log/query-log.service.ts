import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  and,
  count,
  countDistinct,
  desc,
  eq,
  gte,
  ilike,
  lt,
  sql,
  type SQL,
} from 'drizzle-orm';

import { btcQueryRecord } from '@server/database/tables';
import { APP_DB } from '@server/database/db.module';
import type { AppDatabase } from '@server/database/db.module';
import { maskAddress, errorSummary } from '@server/common/middleware/request-log.middleware';
import type {
  AdminQueryRecord,
  AdminQueryRecordFilter,
  AdminQueryRecordPage,
  AdminStats,
} from '@shared/api.interface';

import {
  formatShanghaiDate,
  parseQueryDateRange,
  startOfShanghaiDayOffset,
} from './query-date';

const TREND_DAYS = 30;

export interface RecordBtcQueryInput {
  address: string;
  success: boolean;
  fundedSat: number;
  spentSat: number;
  txCount: number;
  /** 1.2.x.x 形式的掩码 IP，没取到时为空串 */
  ipMasked?: string;
}

export interface QueryRecordExportResult {
  items: AdminQueryRecord[];
  total: number;
  truncated: boolean;
}

@Injectable()
export class QueryLogService {
  private readonly logger = new Logger(QueryLogService.name);

  constructor(
    @Inject(APP_DB) private readonly db: AppDatabase,
  ) {}

  async recordQuery(input: RecordBtcQueryInput): Promise<void> {
    const address = input.address.trim().slice(0, 120);
    try {
      await this.db.insert(btcQueryRecord).values({
        address,
        success: input.success,
        fundedSat: input.fundedSat,
        spentSat: input.spentSat,
        txCount: input.txCount,
        ipMasked: (input.ipMasked ?? '').slice(0, 48),
        queriedAt: new Date(),
      });
    } catch (error) {
      // 错误堆栈里可能带 SQL 绑定参数（含完整地址），只记错误名与消息，不打 stack
      this.logger.error(
        `写入查询记录失败：${maskAddress(address) || '空地址'} ${errorSummary(error)}`,
      );
    }
  }

  async listRecords(
    filter: AdminQueryRecordFilter,
    page: number,
    pageSize: number,
  ): Promise<AdminQueryRecordPage> {
    const where = this.buildWhere(filter);
    const [totalRows, rows] = await Promise.all([
      this.db
        .select({ total: count() })
        .from(btcQueryRecord)
        .where(where),
      this.db
        .select(this.recordFields())
        .from(btcQueryRecord)
        .where(where)
        .orderBy(desc(btcQueryRecord.queriedAt))
        .limit(pageSize)
        .offset((page - 1) * pageSize),
    ]);

    return {
      items: rows.map((row) => this.toAdminRecord(row)),
      total: totalRows[0]?.total ?? 0,
      page,
      pageSize,
    };
  }

  async listRecordsForExport(
    filter: AdminQueryRecordFilter,
    limit: number,
  ): Promise<QueryRecordExportResult> {
    const where = this.buildWhere(filter);
    const [totalRows, rows] = await Promise.all([
      this.db
        .select({ total: count() })
        .from(btcQueryRecord)
        .where(where),
      this.db
        .select(this.recordFields())
        .from(btcQueryRecord)
        .where(where)
        .orderBy(desc(btcQueryRecord.queriedAt))
        .limit(limit),
    ]);
    const total = totalRows[0]?.total ?? 0;
    return {
      items: rows.map((row) => this.toAdminRecord(row)),
      total,
      truncated: total > rows.length,
    };
  }

  async getStats(): Promise<AdminStats> {
    const trendStart = startOfShanghaiDayOffset(TREND_DAYS - 1);
    const [totalRows, topRows, recentRows, trendRows] = await Promise.all([
      this.db
        .select({
          totalQueries: count(),
          uniqueAddresses: countDistinct(btcQueryRecord.address),
        })
        .from(btcQueryRecord),
      this.db
        .select({
          address: btcQueryRecord.address,
          queryCount: count(),
        })
        .from(btcQueryRecord)
        .groupBy(btcQueryRecord.address)
        .orderBy(desc(count()))
        .limit(8),
      this.db
        .select(this.recordFields())
        .from(btcQueryRecord)
        .orderBy(desc(btcQueryRecord.queriedAt))
        .limit(8),
      this.db
        .select({
          date: sql<string>`to_char(${btcQueryRecord.queriedAt} AT TIME ZONE 'Asia/Shanghai', 'YYYY-MM-DD')`,
          queryCount: count(),
        })
        .from(btcQueryRecord)
        .where(gte(btcQueryRecord.queriedAt, trendStart))
        .groupBy(sql`1`)
        .orderBy(sql`1`),
    ]);

    const counts = new Map<string, number>();
    for (const row of trendRows) {
      counts.set(row.date, row.queryCount);
    }
    const trend = Array.from(
      { length: TREND_DAYS },
      (_item, index) => {
        const date = formatShanghaiDate(
          new Date(trendStart.getTime() + index * 24 * 60 * 60 * 1000),
        );
        return {
          date,
          queryCount: counts.get(date) ?? 0,
        };
      },
    );

    return {
      totalQueries: totalRows[0]?.totalQueries ?? 0,
      uniqueAddresses: totalRows[0]?.uniqueAddresses ?? 0,
      topAddresses: topRows,
      recentRecords: recentRows.map((row) => this.toAdminRecord(row)),
      trend,
      rangeDays: TREND_DAYS,
    };
  }

  private buildWhere(filter: AdminQueryRecordFilter): SQL | undefined {
    const conditions: SQL[] = [];
    const address = filter.address?.trim();
    if (address) {
      conditions.push(ilike(btcQueryRecord.address, `%${address}%`));
    }
    const range = parseQueryDateRange(filter.from, filter.to);
    if (range.from) {
      conditions.push(gte(btcQueryRecord.queriedAt, range.from));
    }
    if (range.toExclusive) {
      conditions.push(lt(btcQueryRecord.queriedAt, range.toExclusive));
    }
    if (filter.success !== undefined) {
      conditions.push(eq(btcQueryRecord.success, filter.success));
    }
    return conditions.length > 0 ? and(...conditions) : undefined;
  }

  private recordFields() {
    return {
      id: btcQueryRecord.id,
      address: btcQueryRecord.address,
      success: btcQueryRecord.success,
      fundedSat: btcQueryRecord.fundedSat,
      spentSat: btcQueryRecord.spentSat,
      txCount: btcQueryRecord.txCount,
      ipMasked: btcQueryRecord.ipMasked,
      queriedAt: btcQueryRecord.queriedAt,
    };
  }

  private toAdminRecord(row: {
    id: string;
    address: string;
    success: boolean;
    fundedSat: number;
    spentSat: number;
    txCount: number;
    ipMasked: string;
    queriedAt: Date;
  }): AdminQueryRecord {
    return {
      id: row.id,
      address: row.address,
      success: row.success,
      fundedSat: row.fundedSat,
      spentSat: row.spentSat,
      txCount: row.txCount,
      ipMasked: row.ipMasked,
      queriedAt: row.queriedAt.toISOString(),
    };
  }
}
