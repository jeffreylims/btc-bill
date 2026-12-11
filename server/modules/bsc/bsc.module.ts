import { Module } from '@nestjs/common';

import { EvmModule } from '@server/modules/evm/evm.module';

import { BscService } from './bsc.service';

@Module({
  imports: [EvmModule],
  providers: [BscService],
  exports: [BscService],
})
export class BscModule {}
