import { Injectable, Logger } from '@nestjs/common';

import type {
  AdminQueryRecord,
  AdminQueryRecordFilter,
  AdminQueryRecordPage,
  AdminStats,
} from '@shared/api.interface';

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

/**
 * 隐私口径：前台查询历史不再落库，不保存可还原「查过什么地址」的记录。
 *
 * 防滥用 / 排障所需的短期计数走通用 counter_event 计数表（按时间窗聚合、到期清理），
 * 不在本服务写地址历史。下列方法保留空实现以兼容既有调用链与后台接口。
 */
@Injectable()
export class QueryLogService {
  private readonly logger = new Logger(QueryLogService.name);

  /** 不再写入查询记录表；保留签名避免改动调用链 */
  async recordQuery(_input: RecordBtcQueryInput): Promise<void> {
    // 有意落库关闭：地址、收付、掩码 IP 等查询历史不再持久化
    this.logger.debug('查询记录已按隐私口径跳过落库');
  }

  async listRecords(
    _filter: AdminQueryRecordFilter,
    page: number,
    pageSize: number,
  ): Promise<AdminQueryRecordPage> {
    return { items: [], total: 0, page, pageSize };
  }

  async listRecordsForExport(
    _filter: AdminQueryRecordFilter,
    _limit: number,
  ): Promise<QueryRecordExportResult> {
    return { items: [], total: 0, truncated: false };
  }

  /** 不落库后没有长期查询历史可统计；地址类指标不再提供，避免展示可关联到个人的信息 */
  async getStats(): Promise<AdminStats> {
    return {
      totalQueries: 0,
      uniqueAddresses: 0,
      topAddresses: [],
      recentRecords: [],
      trend: [],
      rangeDays: 0,
    };
  }
}
