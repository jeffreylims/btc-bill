import { Controller, Get, Param, Query } from '@nestjs/common';

import type {
  ChainAddressBill,
  ChainConfigList,
} from '@shared/api.interface';

import { ChainRegistryService } from './chain.registry';

@Controller('api/chain')
export class ChainController {
  constructor(private readonly chainRegistry: ChainRegistryService) {}

  @Get('config')
  getChainConfig(): ChainConfigList {
    return { chains: this.chainRegistry.getConfigs() };
  }

  @Get(':chain/address/:address')
  async getAddressBill(
    @Param('chain') chain: string,
    @Param('address') address: string,
    @Query('refresh') refresh?: string,
  ): Promise<ChainAddressBill> {
    const adapter = this.chainRegistry.getAdapter(chain);
    return adapter.getAddressBill(address, { bypassCache: refresh === '1' });
  }
}
