import { Controller, Get, Param, Query, Req } from '@nestjs/common';
import type { Request } from 'express';

import type {
  ChainBillView,
  ChainConfigList,
} from '@shared/api.interface';
import { getClientIp, maskIp } from '@server/common/utils/client-ip';
import { ChainRegistryService } from '@server/modules/chain/chain.registry';

import { BillViewService } from './bill-view.service';

@Controller('api/v1/chain')
export class BillViewController {
  constructor(
    private readonly billViewService: BillViewService,
    private readonly chainRegistry: ChainRegistryService,
  ) {}

  @Get('config')
  async getChainConfig(): Promise<ChainConfigList> {
    const chains = await this.chainRegistry.getConfigs();
    return { chains };
  }

  @Get(':chain/address/:address')
  async getAddressBill(
    @Param('chain') chain: string,
    @Param('address') address: string,
    @Query('refresh') refresh: string | undefined,
    @Req() req: Request,
  ): Promise<ChainBillView> {
    return this.billViewService.getView(
      chain,
      address,
      refresh === '1',
      maskIp(getClientIp(req)),
    );
  }
}

@Controller('api/chain')
export class LegacyChainController {
  constructor(
    private readonly billViewService: BillViewService,
    private readonly chainRegistry: ChainRegistryService,
  ) {}

  @Get('config')
  async getChainConfig(): Promise<ChainConfigList> {
    const chains = await this.chainRegistry.getConfigs();
    return { chains };
  }

  @Get(':chain/address/:address')
  async getAddressBill(
    @Param('chain') chain: string,
    @Param('address') address: string,
    @Query('refresh') refresh: string | undefined,
    @Req() req: Request,
  ): Promise<ChainBillView> {
    return this.billViewService.getView(
      chain,
      address,
      refresh === '1',
      maskIp(getClientIp(req)),
    );
  }
}
