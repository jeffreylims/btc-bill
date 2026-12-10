import { APP_FILTER } from '@nestjs/core';
import { Module } from '@nestjs/common';
import { PlatformModule } from '@lark-apaas/fullstack-nestjs-core';

import { GlobalExceptionFilter } from './common/filters/exception.filter';
import { AdminModule } from './modules/admin/admin.module';
import { BillViewModule } from './modules/bill-view/bill-view.module';
import { BtcModule } from './modules/btc/btc.module';
import { ChainModule } from './modules/chain/chain.module';
import { EthModule } from './modules/eth/eth.module';
import { QueryLogModule } from './modules/query-log/query-log.module';
import { SolanaModule } from './modules/solana/solana.module';
import { TronModule } from './modules/tron/tron.module';
import { VerdictModule } from './modules/verdict/verdict.module';
import { ViewModule } from './modules/view/view.module';

@Module({
  imports: [
    // 平台 Module，提供平台能力
    PlatformModule.forRoot(),
    // ====== @route-section: business-modules START ======
    // Place all business modules here.Do NOT add fallback modules here.
    QueryLogModule,
    BtcModule,
    EthModule,
    TronModule,
    SolanaModule,
    ChainModule,
    BillViewModule,
    VerdictModule,
    AdminModule,
    // ====== @route-section: business-modules END ======

    // ⚠️ @route-order: last
    // ViewModule is the fallback route module, must be registered last.
    ViewModule,
  ],
  providers: [
    {
      provide: APP_FILTER,
      useClass: GlobalExceptionFilter,
    },
  ],
})
export class AppModule {}
