import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  Post,
  Put,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';

import { getClientIp, maskIp } from '@server/common/utils/client-ip';
import { QueryLogService } from '@server/modules/query-log/query-log.service';
import { buildQueryRecordCsv } from '@server/modules/query-log/query-record-csv';
import { formatShanghaiDate } from '@server/modules/query-log/query-date';
import { AdminAuditService } from '@server/modules/admin-audit/admin-audit.service';
import { AppConfigService } from '@server/modules/app-config/app-config.service';
import { UpstreamHealthService } from '@server/modules/upstream/upstream-health.service';
import type {
  AdminAuditFilter,
  AdminAuditPage,
  AdminConfigSnapshot,
  AdminQueryRecordFilter,
  AdminQueryRecordPage,
  AdminSessionList,
  AdminStats,
  UpstreamHealthSnapshot,
} from '@shared/api.interface';
import {
  isAdminConfigKey,
  isUpstreamSourceId,
} from '@shared/api.interface';

import { AdminAuthService } from './admin-auth.service';
import type { AdminRequest } from './admin-request.type';
import { AdminSessionGuard } from './admin-session.guard';
import { AdminAuditQueryDto } from './dto/admin-audit-query.dto';
import { AdminConfigUpdateDto } from './dto/admin-config-update.dto';
import { AdminRecordsQueryDto } from './dto/admin-records-query.dto';
import { AdminUpstreamFaultDto } from './dto/admin-upstream-fault.dto';

const EXPORT_LIMIT = 5000;

function recordFilter(query: AdminRecordsQueryDto): AdminQueryRecordFilter {
  return {
    address: query.address,
    from: query.from,
    to: query.to,
    success: query.success,
  };
}

function filterSummary(filter: AdminQueryRecordFilter): string {
  const parts: string[] = [];
  if (filter.address) {
    parts.push(`地址含 ${filter.address}`);
  }
  if (filter.from) {
    parts.push(`起始 ${filter.from}`);
  }
  if (filter.to) {
    parts.push(`截止 ${filter.to}`);
  }
  if (filter.success === true) {
    parts.push('仅成功');
  }
  if (filter.success === false) {
    parts.push('仅失败');
  }
  return parts.length > 0 ? parts.join('，') : '无筛选';
}

@Controller('api/admin/v1')
@UseGuards(AdminSessionGuard)
export class AdminConsoleV1Controller {
  constructor(
    protected readonly queryLogService: QueryLogService,
    protected readonly adminAuthService: AdminAuthService,
    protected readonly auditService: AdminAuditService,
    protected readonly configService: AppConfigService,
    protected readonly upstreamHealthService: UpstreamHealthService,
  ) {}

  @Get('stats')
  getStats(): Promise<AdminStats> {
    return this.queryLogService.getStats();
  }

  @Get('records/export')
  async exportRecords(
    @Query() query: AdminRecordsQueryDto,
    @Req() req: AdminRequest,
    @Res() res: Response,
  ): Promise<void> {
    const filter = recordFilter(query);
    const result = await this.queryLogService.listRecordsForExport(
      filter,
      EXPORT_LIMIT,
    );
    const ipMasked = maskIp(getClientIp(req));
    await this.auditService.record({
      action: 'export',
      actor: req.adminSession?.username ?? '',
      ipMasked,
      summary: `导出查询记录 ${result.items.length} 条${
        result.truncated ? '（已截断）' : ''
      }；筛选：${filterSummary(filter)}`,
    });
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
      recordFilter(query),
      query.page ?? 1,
      query.pageSize ?? 20,
    );
  }

  @Get('audit')
  getAudit(@Query() query: AdminAuditQueryDto): Promise<AdminAuditPage> {
    const filter: AdminAuditFilter = {
      action: query.action,
      actor: query.actor,
      from: query.from,
      to: query.to,
    };
    return this.auditService.list(filter, query.page ?? 1, query.pageSize ?? 20);
  }

  @Get('config')
  getConfig(): Promise<AdminConfigSnapshot> {
    return this.configService.getSnapshot();
  }

  @Put('config/:key')
  async updateConfig(
    @Param('key') key: string,
    @Body() dto: AdminConfigUpdateDto,
    @Req() req: AdminRequest,
  ): Promise<AdminConfigSnapshot> {
    if (!isAdminConfigKey(key)) {
      throw new BadRequestException('未知的配置项');
    }
    return this.configService.update(
      key,
      dto.value,
      req.adminSession?.username ?? '',
      maskIp(getClientIp(req)),
    );
  }

  /** 上游健康快照：近 1 小时成功率、平均耗时与熔断状态 */
  @Get('upstream/health')
  async getUpstreamHealth(): Promise<UpstreamHealthSnapshot> {
    return this.upstreamHealthService.snapshot();
  }

  /**
   * 本地故障演练开关：把某个上游源在本进程内标记为不可用，用于验证熔断与降级。
   * 只允许在非生产环境使用；生产环境 faultInjectEnabled 为 false，直接拒绝。
   */
  @Post('upstream/fault')
  async setUpstreamFault(
    @Body() dto: AdminUpstreamFaultDto,
  ): Promise<UpstreamHealthSnapshot> {
    if (!isUpstreamSourceId(dto.sourceId)) {
      throw new BadRequestException('未知的上游源');
    }
    if (!this.upstreamHealthService.faultInjectEnabled) {
      throw new ForbiddenException('当前环境不支持故障注入');
    }
    this.upstreamHealthService.setFault(dto.sourceId, dto.down);
    return this.upstreamHealthService.snapshot();
  }

  @Get('sessions')
  listSessions(@Req() req: AdminRequest): Promise<AdminSessionList> {
    return this.adminAuthService.listSessions(
      req.adminSession?.sessionId ?? '',
    );
  }

  @Put('sessions/:id/revoke')
  async revokeSession(
    @Param('id') id: string,
    @Req() req: AdminRequest,
  ): Promise<{ success: boolean }> {
    await this.adminAuthService.revokeSession(
      id,
      req.adminSession?.username ?? '',
      maskIp(getClientIp(req)),
    );
    return { success: true };
  }
}

/** 旧后台接口路径，保留兼容转发 */
@Controller('api/admin')
export class AdminConsoleController extends AdminConsoleV1Controller {
  constructor(
    queryLogService: QueryLogService,
    adminAuthService: AdminAuthService,
    auditService: AdminAuditService,
    configService: AppConfigService,
    upstreamHealthService: UpstreamHealthService,
  ) {
    super(
      queryLogService,
      adminAuthService,
      auditService,
      configService,
      upstreamHealthService,
    );
  }
}
