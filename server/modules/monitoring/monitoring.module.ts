import { Module } from '@nestjs/common';

import { AdminModule } from '@server/modules/admin/admin.module';
import { AdminAuditModule } from '@server/modules/admin-audit/admin-audit.module';
import { UpstreamModule } from '@server/modules/upstream/upstream.module';

import { AlertNotifierService } from './alert-notifier.service';
import { AlertService } from './alert.service';
import { MonitorController } from './monitor.controller';
import { MonitoringMetricsService } from './monitoring-metrics.service';

@Module({
  imports: [UpstreamModule, AdminAuditModule, AdminModule],
  controllers: [MonitorController],
  providers: [MonitoringMetricsService, AlertNotifierService, AlertService],
  exports: [MonitoringMetricsService, AlertService],
})
export class MonitoringModule {}
