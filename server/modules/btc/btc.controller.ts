import { Controller, Get, Param } from '@nestjs/common';

import type { BtcMempoolSnapshot } from '@shared/api.interface';

import { BtcService } from './btc.service';

@Controller('api/btc')
export class BtcController {
  constructor(private readonly btcService: BtcService) {}

  @Get('address/:address/mempool')
  async getMempoolSnapshot(
    @Param('address') address: string,
  ): Promise<BtcMempoolSnapshot> {
    return this.btcService.getMempoolSnapshot(address);
  }
}
