import { Controller, Get, Param, Query } from '@nestjs/common';

import type {
  ChainBillView,
  ChainConfigList,
} from '@shared/api.interface';
import { ChainRegistryService } from '@server/modules/chain/chain.registry';

import { BillViewService } from './bill-view.service';

@Controller('api/v1/chain')
export class BillViewController {
  constructor(
    private readonly billViewService: BillViewService,
    private readonly chainRegistry: ChainRegistryService,
  ) {}

  @Get('config')
  getChainConfig(): ChainConfigList {
    return { chains: this.chainRegistry.getConfigs() };
  }

  @Get(':chain/address/:address')
  async getAddressBill(
    @Param('chain') chain: string,
    @Param('address') address: string,
    @Query('refresh') refresh?: string,
  ): Promise<ChainBillView> {
    return this.billViewService.getView(chain, address, refresh === '1');
  }
}

@Controller('api/chain')
export class LegacyChainController {
  constructor(private readonly billViewService: BillViewService) {}

  @Get(':chain/address/:address')
  async getAddressBill(
    @Param('chain') chain: string,
    @Param('address') address: string,
    @Query('refresh') refresh?: string,
  ): Promise<ChainBillView> {
    return this.billViewService.getView(chain, address, refresh === '1');
  }
}
