import { Module } from '@nestjs/common';

import { BillViewModule } from '@server/modules/bill-view/bill-view.module';
import { ChainModule } from '@server/modules/chain/chain.module';

import { BillShareController } from './share.controller';
import { BillShareService } from './share.service';

@Module({
  imports: [BillViewModule, ChainModule],
  controllers: [BillShareController],
  providers: [BillShareService],
  exports: [BillShareService],
})
export class BillShareModule {}
