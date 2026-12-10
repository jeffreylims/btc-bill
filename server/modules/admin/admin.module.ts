import { Module } from '@nestjs/common';

import { QueryLogModule } from '@server/modules/query-log/query-log.module';

import { AdminAuthController } from './admin-auth.controller';
import { AdminAuthService } from './admin-auth.service';
import { AdminRecordsController } from './admin-records.controller';
import { AdminSessionGuard } from './admin-session.guard';

@Module({
  imports: [QueryLogModule],
  controllers: [AdminAuthController, AdminRecordsController],
  providers: [AdminAuthService, AdminSessionGuard],
})
export class AdminModule {}
