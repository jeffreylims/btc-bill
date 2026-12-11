import { Module } from '@nestjs/common';

import { AdminAuditModule } from '@server/modules/admin-audit/admin-audit.module';

import { AppConfigService } from './app-config.service';

@Module({
  imports: [AdminAuditModule],
  providers: [AppConfigService],
  exports: [AppConfigService],
})
export class AppConfigModule {}
