import { APP_FILTER } from '@nestjs/core';

import { GlobalExceptionFilter } from './common/filters/exception.filter';
import { DatabaseModule } from './database/db.module';
import { AdminModule } from './modules/admin/admin.module';
import { ApiKeyModule } from './modules/api-key/api-key.module';
import { BillPdfModule } from './modules/bill-pdf/bill-pdf.module';
import { BillViewModule } from './modules/bill-view/bill-view.module';
import { BtcModule } from './modules/btc/btc.module';
import { ChainModule } from './modules/chain/chain.module';
import { EthModule } from './modules/eth/eth.module';
import { ExplorerModule } from './modules/explorer/explorer.module';
import { GramModule } from './modules/gram/gram.module';
import { MonitoringModule } from './modules/monitoring/monitoring.module';
import { QueryLogModule } from './modules/query-log/query-log.module';
import { BillShareModule } from './modules/share/share.module';
import { SiteModule } from './modules/site/site.module';
import { SolanaModule } from './modules/solana/solana.module';
import { TronModule } from './modules/tron/tron.module';
import { UpstreamModule } from './modules/upstream/upstream.module';
import { VerdictModule } from './modules/verdict/verdict.module';

/**
 * 业务模块清单：平台预览（app.module）与自建入口（app.selfhost.module）共用，
 * 两边都不含平台包，平台专属能力只在 app.module 里追加。
 */
export const BUSINESS_MODULES = [
  DatabaseModule,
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
  ExplorerModule,
  AdminModule,
  ApiKeyModule,
  SiteModule,
] as const;

export const APP_PROVIDERS = [
  {
    provide: APP_FILTER,
    useClass: GlobalExceptionFilter,
  },
] as const;
