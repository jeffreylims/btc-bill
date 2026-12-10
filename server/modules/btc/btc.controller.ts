import { Controller, Get, Param, Query } from '@nestjs/common';

import type {
  BtcAddressBill,
  BtcMempoolSnapshot,
} from '@shared/api.interface';

import { BtcChainAdapter } from './btc-chain.adapter';
import { BtcService } from './btc.service';

@Controller('api/btc')
export class BtcController {
  constructor(
    private readonly btcService: BtcService,
    private readonly btcChainAdapter: BtcChainAdapter,
  ) {}

  @Get('address/:address/mempool')
  async getMempoolSnapshot(
    @Param('address') address: string,
  ): Promise<BtcMempoolSnapshot> {
    return this.btcService.getMempoolSnapshot(address);
  }

  @Get('address/:address')
  async getAddressBill(
    @Param('address') address: string,
    @Query('refresh') refresh?: string,
  ): Promise<BtcAddressBill> {
    return this.btcChainAdapter.getAddressBill(address, {
      bypassCache: refresh === '1',
    });
  }
}
