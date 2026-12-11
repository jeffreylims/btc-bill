import { Module } from '@nestjs/common';

import { UpstreamModule } from '@server/modules/upstream/upstream.module';

import { GramChainAdapter } from './gram-chain.adapter';
import { GramService } from './gram.service';

@Module({
  imports: [UpstreamModule],
  providers: [GramService, GramChainAdapter],
  exports: [GramChainAdapter],
})
export class GramModule {}
