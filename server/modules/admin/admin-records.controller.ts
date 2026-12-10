import {
  Controller,
  Get,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';

import type {
  AdminQueryRecordPage,
  AdminStats,
} from '@shared/api.interface';
import { QueryLogService } from '@server/modules/query-log/query-log.service';
import { buildQueryRecordCsv } from '@server/modules/query-log/query-record-csv';
import { formatShanghaiDate } from '@server/modules/query-log/query-date';

import { AdminSessionGuard } from './admin-session.guard';
import { AdminRecordsQueryDto } from './dto/admin-records-query.dto';

const EXPORT_LIMIT = 5000;

@Controller('api/admin')
@UseGuards(AdminSessionGuard)
export class AdminRecordsController {
  constructor(private readonly queryLogService: QueryLogService) {}

  @Get('stats')
  getStats(): Promise<AdminStats> {
    return this.queryLogService.getStats();
  }

  @Get('records/export')
  async exportRecords(
    @Query() query: AdminRecordsQueryDto,
    @Res() res: Response,
  ): Promise<void> {
    const result = await this.queryLogService.listRecordsForExport(
      {
        address: query.address,
        from: query.from,
        to: query.to,
        success: query.success,
      },
      EXPORT_LIMIT,
    );
    const filename = `btc-query-records-${formatShanghaiDate(new Date())}.csv`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${filename}"`,
    );
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Export-Truncated', String(result.truncated));
    res.send(`\uFEFF${buildQueryRecordCsv(result.items)}`);
  }

  @Get('records')
  getRecords(
    @Query() query: AdminRecordsQueryDto,
  ): Promise<AdminQueryRecordPage> {
    return this.queryLogService.listRecords(
      {
        address: query.address,
        from: query.from,
        to: query.to,
        success: query.success,
      },
      query.page ?? 1,
      query.pageSize ?? 20,
    );
  }
}
