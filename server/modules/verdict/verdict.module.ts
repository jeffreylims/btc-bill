import { Module } from '@nestjs/common';

import { ChainModule } from '@server/modules/chain/chain.module';

import { VerdictController } from './verdict.controller';
import { VerdictService } from './verdict.service';

@Module({
  imports: [ChainModule],
  controllers: [VerdictController],
  providers: [VerdictService],
})
export class VerdictModule {}
