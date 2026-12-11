import { Module } from '@nestjs/common';

import { AppConfigModule } from '@server/modules/app-config/app-config.module';
import { BscModule } from '@server/modules/bsc/bsc.module';
import { BtcModule } from '@server/modules/btc/btc.module';
import { EthModule } from '@server/modules/eth/eth.module';
import { GramModule } from '@server/modules/gram/gram.module';
import { SolanaModule } from '@server/modules/solana/solana.module';
import { TronModule } from '@server/modules/tron/tron.module';

import { BscChainAdapter } from './adapters/bsc-chain.adapter';
import { ChainController } from './chain.controller';
import { ChainRegistryService } from './chain.registry';

@Module({
  imports: [
    AppConfigModule,
    BtcModule,
    EthModule,
    BscModule,
    TronModule,
    SolanaModule,
    GramModule,
  ],
  controllers: [ChainController],
  providers: [BscChainAdapter, ChainRegistryService],
  exports: [ChainRegistryService],
})
export class ChainModule {}
