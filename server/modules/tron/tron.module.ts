import { Module } from '@nestjs/common';

import { UpstreamModule } from '@server/modules/upstream/upstream.module';

import { TronChainAdapter } from './tron-chain.adapter';
import { TronService } from './tron.service';

@Module({
  imports: [UpstreamModule],
  providers: [TronService, TronChainAdapter],
  exports: [TronChainAdapter],
})
export class TronModule {}
