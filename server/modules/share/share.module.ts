import { Module } from '@nestjs/common';

import { AdminModule } from '@server/modules/admin/admin.module';
import { AdminAuditModule } from '@server/modules/admin-audit/admin-audit.module';
import { BillViewModule } from '@server/modules/bill-view/bill-view.module';
import { ChainModule } from '@server/modules/chain/chain.module';

import { BillShareAdminController } from './share-admin.controller';
import { BillShareController } from './share.controller';
import { BillShareService } from './share.service';

@Module({
  imports: [BillViewModule, ChainModule, AdminModule, AdminAuditModule],
  controllers: [BillShareController, BillShareAdminController],
  providers: [BillShareService],
  exports: [BillShareService],
})
export class BillShareModule {}
