import { Module } from '@nestjs/common';

import { AppConfigModule } from '@server/modules/app-config/app-config.module';
import { ChainModule } from '@server/modules/chain/chain.module';

import {
  BillViewController,
  LegacyChainController,
} from './bill-view.controller';
import { BillViewService } from './bill-view.service';

@Module({
  imports: [AppConfigModule, ChainModule],
  controllers: [BillViewController, LegacyChainController],
  providers: [BillViewService],
  exports: [BillViewService],
})
export class BillViewModule {}
