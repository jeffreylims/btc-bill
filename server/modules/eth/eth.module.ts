import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';

import { EthChainAdapter } from './eth-chain.adapter';
import { EthService } from './eth.service';

@Module({
  imports: [HttpModule.register({ timeout: 15_000 })],
  providers: [EthService, EthChainAdapter],
  exports: [EthChainAdapter],
})
export class EthModule {}
