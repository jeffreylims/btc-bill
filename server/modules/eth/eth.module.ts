import { Module } from '@nestjs/common';

import { EvmModule } from '@server/modules/evm/evm.module';

import { EthChainAdapter } from './eth-chain.adapter';
import { EthService } from './eth.service';

@Module({
  imports: [EvmModule],
  providers: [EthService, EthChainAdapter],
  exports: [EthChainAdapter],
})
export class EthModule {}
