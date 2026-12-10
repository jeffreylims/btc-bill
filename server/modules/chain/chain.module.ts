import { Module } from '@nestjs/common';

import { BtcModule } from '@server/modules/btc/btc.module';

import { BscChainAdapter } from './adapters/bsc-chain.adapter';
import { EthChainAdapter } from './adapters/eth-chain.adapter';
import { ChainController } from './chain.controller';
import { ChainRegistryService } from './chain.registry';

@Module({
  imports: [BtcModule],
  controllers: [ChainController],
  providers: [EthChainAdapter, BscChainAdapter, ChainRegistryService],
})
export class ChainModule {}
