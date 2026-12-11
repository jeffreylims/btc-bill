import { Controller, Get, UseGuards } from '@nestjs/common';

import { AdminSessionGuard } from '@server/modules/admin/admin-session.guard';
import { AllowPendingPassword } from '@server/modules/admin/admin-guard.decorators';
import type { MonitorMetricsSnapshot } from '@shared/api.interface';

import { AlertService } from './alert.service';
import { AlertNotifierService } from './alert-notifier.service';
import { MonitoringMetricsService } from './monitoring-metrics.service';

/** 监控指标只读接口：后台会话鉴权，仅展示进程内内存统计 */
@Controller('api/admin/v1/monitor')
@UseGuards(AdminSessionGuard)
export class MonitorController {
  constructor(
    private readonly metrics: MonitoringMetricsService,
    private readonly alerts: AlertService,
    private readonly notifier: AlertNotifierService,
  ) {}

  @Get('metrics')
  @AllowPendingPassword()
  getMetrics(): MonitorMetricsSnapshot {
    const collected = this.metrics.collect();
    return {
      generatedAt: collected.generatedAt,
      thresholds: collected.thresholds,
      channels: this.notifier.channelStatus(),
      sources: this.alerts.decorate(collected.sources),
      siteRateLimit: collected.siteRateLimit,
      loginLockout: {
        count: collected.loginLockout,
        source: 'admin_login_attempt（后台登录失败锁定，按用户名维度，进程内累计）',
      },
      recentAlerts: this.alerts.recentAlerts(),
    };
  }
}
