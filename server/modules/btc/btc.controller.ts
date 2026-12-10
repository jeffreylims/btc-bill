import { Controller, Get, Param } from '@nestjs/common';

import type { BtcAddressBill } from '@shared/api.interface';
import { QueryLogService } from '@server/modules/query-log/query-log.service';

import { BtcService } from './btc.service';

@Controller('api/btc')
export class BtcController {
  constructor(
    private readonly btcService: BtcService,
    private readonly queryLogService: QueryLogService,
  ) {}

  @Get('address/:address')
  async getAddressBill(
    @Param('address') address: string,
  ): Promise<BtcAddressBill> {
    try {
      const bill = await this.btcService.getAddressBill(address);
      await this.queryLogService.recordQuery({
        address: bill.address,
        success: true,
        fundedSat: bill.chainStats.fundedSat,
        spentSat: bill.chainStats.spentSat,
        txCount: bill.chainStats.txCount,
      });
      return bill;
    } catch (error) {
      await this.queryLogService.recordQuery({
        address,
        success: false,
        fundedSat: 0,
        spentSat: 0,
        txCount: 0,
      });
      throw error;
    }
  }
}
