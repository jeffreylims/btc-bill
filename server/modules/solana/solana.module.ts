import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';

import { SolanaChainAdapter } from './solana-chain.adapter';
import { SolanaService } from './solana.service';

@Module({
  imports: [HttpModule.register({ timeout: 30_000 })],
  providers: [SolanaService, SolanaChainAdapter],
  exports: [SolanaChainAdapter],
})
export class SolanaModule {}
