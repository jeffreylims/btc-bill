import { Module } from '@nestjs/common';

import { AdminAuditModule } from '@server/modules/admin-audit/admin-audit.module';
import { AppConfigModule } from '@server/modules/app-config/app-config.module';
import { QueryLogModule } from '@server/modules/query-log/query-log.module';

import {
  AdminAuthController,
  AdminAuthV1Controller,
} from './admin-auth.controller';
import { AdminAuthService } from './admin-auth.service';
import {
  AdminConsoleController,
  AdminConsoleV1Controller,
} from './admin-console.controller';
import { AdminLockoutService } from './admin-lockout.service';
import { AdminSessionGuard } from './admin-session.guard';

@Module({
  imports: [QueryLogModule, AdminAuditModule, AppConfigModule],
  controllers: [
    AdminAuthV1Controller,
    AdminAuthController,
    AdminConsoleV1Controller,
    AdminConsoleController,
  ],
  providers: [AdminAuthService, AdminLockoutService, AdminSessionGuard],
})
export class AdminModule {}
