import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';

import { QueryLogModule } from '@server/modules/query-log/query-log.module';
import { UpstreamModule } from '@server/modules/upstream/upstream.module';

import { BtcChainAdapter } from './btc-chain.adapter';
import { BtcController } from './btc.controller';
import { BtcService } from './btc.service';

@Module({
  imports: [
    HttpModule.register({ timeout: 10_000 }),
    QueryLogModule,
    UpstreamModule,
  ],
  controllers: [BtcController],
  providers: [BtcService, BtcChainAdapter],
  exports: [BtcService, BtcChainAdapter],
})
export class BtcModule {}
