import { Module } from '@nestjs/common';

import { ChainModule } from '@server/modules/chain/chain.module';

import {
  BillViewController,
  LegacyChainController,
} from './bill-view.controller';
import { BillViewService } from './bill-view.service';

@Module({
  imports: [ChainModule],
  controllers: [BillViewController, LegacyChainController],
  providers: [BillViewService],
  exports: [BillViewService],
})
export class BillViewModule {}
