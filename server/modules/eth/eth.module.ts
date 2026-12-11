import { Module } from '@nestjs/common';

import { UpstreamModule } from '@server/modules/upstream/upstream.module';

import { EthChainAdapter } from './eth-chain.adapter';
import { EthService } from './eth.service';

@Module({
  imports: [UpstreamModule],
  providers: [EthService, EthChainAdapter],
  exports: [EthChainAdapter],
})
export class EthModule {}
