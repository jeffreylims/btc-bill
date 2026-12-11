import { Module } from '@nestjs/common';

import { UpstreamModule } from '@server/modules/upstream/upstream.module';

import { SolanaChainAdapter } from './solana-chain.adapter';
import { SolanaService } from './solana.service';

@Module({
  imports: [UpstreamModule],
  providers: [SolanaService, SolanaChainAdapter],
  exports: [SolanaChainAdapter],
})
export class SolanaModule {}
