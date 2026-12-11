import { Module } from '@nestjs/common';

import { BillViewModule } from '@server/modules/bill-view/bill-view.module';

import {
  BillPdfController,
  LegacyBillPdfController,
} from './bill-pdf.controller';
import { BillPdfService } from './bill-pdf.service';

@Module({
  imports: [BillViewModule],
  controllers: [BillPdfController, LegacyBillPdfController],
  providers: [BillPdfService],
})
export class BillPdfModule {}
