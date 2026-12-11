import { APP_FILTER } from '@nestjs/core';
import { Module } from '@nestjs/common';
import { PlatformModule } from '@lark-apaas/fullstack-nestjs-core';

import { GlobalExceptionFilter } from './common/filters/exception.filter';
import { DatabaseModule } from './database/db.module';

// 自建部署（docker-compose）不加载平台 Module：入口 server/main.selfhost.ts
// 使用标准 Nest 启动；沙箱预览仍由平台 Module 提供日志、静态资源与视图能力。
const isSelfHosted = process.env.SELF_HOSTED === '1';
import { AdminModule } from './modules/admin/admin.module';
import { ApiKeyModule } from './modules/api-key/api-key.module';
import { BillViewModule } from './modules/bill-view/bill-view.module';
import { BillPdfModule } from './modules/bill-pdf/bill-pdf.module';
import { BtcModule } from './modules/btc/btc.module';
import { ChainModule } from './modules/chain/chain.module';
import { EthModule } from './modules/eth/eth.module';
import { GramModule } from './modules/gram/gram.module';
import { QueryLogModule } from './modules/query-log/query-log.module';
import { BillShareModule } from './modules/share/share.module';
import { SiteModule } from './modules/site/site.module';
import { SolanaModule } from './modules/solana/solana.module';
import { TronModule } from './modules/tron/tron.module';
import { UpstreamModule } from './modules/upstream/upstream.module';
import { MonitoringModule } from './modules/monitoring/monitoring.module';
import { VerdictModule } from './modules/verdict/verdict.module';
import { ViewModule } from './modules/view/view.module';

@Module({
  imports: [
    DatabaseModule,
    ...(isSelfHosted ? [] : [PlatformModule.forRoot()]),
    // ====== @route-section: business-modules START ======
    // Place all business modules here.Do NOT add fallback modules here.
    QueryLogModule,
    UpstreamModule,
    MonitoringModule,
    BtcModule,
    EthModule,
    TronModule,
    SolanaModule,
    GramModule,
    ChainModule,
    BillViewModule,
    BillShareModule,
    BillPdfModule,
    VerdictModule,
    AdminModule,
    ApiKeyModule,
    SiteModule,
    // ====== @route-section: business-modules END ======

    // ⚠️ @route-order: last
    // ViewModule is the fallback route module, must be registered last.
    // 自建部署由 main.selfhost.ts 直接托管前端产物，不再使用平台视图路由。
    ...(isSelfHosted ? [] : [ViewModule]),
  ],
  providers: [
    {
      provide: APP_FILTER,
      useClass: GlobalExceptionFilter,
    },
  ],
})
export class AppModule {}
