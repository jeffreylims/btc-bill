import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';

import { TronChainAdapter } from './tron-chain.adapter';
import { TronService } from './tron.service';

@Module({
  imports: [HttpModule.register({ timeout: 45_000 })],
  providers: [TronService, TronChainAdapter],
  exports: [TronChainAdapter],
})
export class TronModule {}
