import { Module } from '@nestjs/common';

import { BillViewModule } from '@server/modules/bill-view/bill-view.module';

import { VerdictController } from './verdict.controller';
import { VerdictService } from './verdict.service';

@Module({
  imports: [BillViewModule],
  controllers: [VerdictController],
  providers: [VerdictService],
})
export class VerdictModule {}
