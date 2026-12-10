import { Module } from '@nestjs/common';

import { BtcModule } from '@server/modules/btc/btc.module';
import { EthModule } from '@server/modules/eth/eth.module';

import { BscChainAdapter } from './adapters/bsc-chain.adapter';
import { ChainController } from './chain.controller';
import { ChainRegistryService } from './chain.registry';

@Module({
  imports: [BtcModule, EthModule],
  controllers: [ChainController],
  providers: [BscChainAdapter, ChainRegistryService],
})
export class ChainModule {}
