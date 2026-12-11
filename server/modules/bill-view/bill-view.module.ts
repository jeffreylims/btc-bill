import { Module } from '@nestjs/common';

import { AppConfigModule } from '@server/modules/app-config/app-config.module';
import { ChainModule } from '@server/modules/chain/chain.module';
import { BillRateLimitGuard } from '@server/common/guards/bill-rate-limit.guard';

import {
  BillViewController,
  LegacyChainController,
} from './bill-view.controller';
import { BillViewService } from './bill-view.service';

@Module({
  imports: [AppConfigModule, ChainModule],
  controllers: [BillViewController, LegacyChainController],
  providers: [BillViewService, BillRateLimitGuard],
  exports: [BillViewService, BillRateLimitGuard],
})
export class BillViewModule {}
