import { Controller, Get, Param, Query, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';

import type {
  BillFingerprintCheck,
  ChainBillView,
  ChainConfigList,
} from '@shared/api.interface';
import { BillRateLimitGuard } from '@server/common/guards/bill-rate-limit.guard';
import { getClientIp, maskIp } from '@server/common/utils/client-ip';
import { ApiKeyGuard } from '@server/modules/api-key/api-key.guard';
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

  @UseGuards(ApiKeyGuard, BillRateLimitGuard)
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

  /** 指纹校验：传指纹 + 链 + 地址，服务端按同一口径复算并返回是否一致 */
  @UseGuards(ApiKeyGuard, BillRateLimitGuard)
  @Get(':chain/address/:address/fingerprint')
  async verifyFingerprint(
    @Param('chain') chain: string,
    @Param('address') address: string,
    @Query('fingerprint') fingerprint: string | undefined,
    @Req() req: Request,
  ): Promise<BillFingerprintCheck> {
    const view = await this.billViewService.getView(
      chain,
      address,
      false,
      maskIp(getClientIp(req)),
    );
    return this.billViewService.checkFingerprint(view, fingerprint ?? '');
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

  @UseGuards(ApiKeyGuard, BillRateLimitGuard)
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

  @UseGuards(ApiKeyGuard, BillRateLimitGuard)
  @Get(':chain/address/:address/fingerprint')
  async verifyFingerprint(
    @Param('chain') chain: string,
    @Param('address') address: string,
    @Query('fingerprint') fingerprint: string | undefined,
    @Req() req: Request,
  ): Promise<BillFingerprintCheck> {
    const view = await this.billViewService.getView(
      chain,
      address,
      false,
      maskIp(getClientIp(req)),
    );
    return this.billViewService.checkFingerprint(view, fingerprint ?? '');
  }
}
