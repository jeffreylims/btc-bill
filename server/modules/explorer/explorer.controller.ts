import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';

import type {
  ExplorerAddressSummary,
  ExplorerAddressTxs,
  ExplorerBlock,
  ExplorerBlockList,
  ExplorerFeeSummary,
  ExplorerSearchResult,
  ExplorerTx,
} from '@shared/explorer.interface';

import { ExplorerRateLimitGuard } from './explorer-rate-limit.guard';
import { ExplorerService } from './explorer.service';

@Controller('api/v1/explorer')
@UseGuards(ExplorerRateLimitGuard)
export class ExplorerController {
  constructor(private readonly explorerService: ExplorerService) {}

  @Get('search')
  async search(@Query('q') q = ''): Promise<ExplorerSearchResult> {
    return this.explorerService.search(q);
  }

  @Get('blocks')
  async listBlocks(@Query('cursor') cursor = ''): Promise<ExplorerBlockList> {
    return this.explorerService.listBlocks(cursor);
  }

  @Get('mempool/fees')
  async fees(): Promise<ExplorerFeeSummary> {
    return this.explorerService.getFees();
  }

  @Get('block/:hashOrHeight')
  async getBlock(
    @Param('hashOrHeight') hashOrHeight: string,
    @Query('cursor') cursor = '',
    @Query('limit') limit = '',
  ): Promise<ExplorerBlock> {
    return this.explorerService.getBlock(hashOrHeight, cursor, limit);
  }

  @Get('tx/:txid')
  async getTx(@Param('txid') txid: string): Promise<ExplorerTx> {
    return this.explorerService.getTx(txid);
  }

  @Get('address/:address')
  async getAddress(
    @Param('address') address: string,
  ): Promise<ExplorerAddressSummary> {
    return this.explorerService.getAddress(address);
  }

  @Get('address/:address/txs')
  async getAddressTxs(
    @Param('address') address: string,
    @Query('cursor') cursor = '',
    @Query('limit') limit = '',
  ): Promise<ExplorerAddressTxs> {
    return this.explorerService.getAddressTxs(address, cursor, limit);
  }
}
