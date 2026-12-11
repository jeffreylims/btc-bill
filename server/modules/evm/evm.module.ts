import { Module } from '@nestjs/common';

import { UpstreamModule } from '@server/modules/upstream/upstream.module';

import { EvmBillService } from './evm-bill.service';

@Module({
  imports: [UpstreamModule],
  providers: [EvmBillService],
  exports: [EvmBillService],
})
export class EvmModule {}
