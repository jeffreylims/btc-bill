import { Injectable } from '@nestjs/common';

import type {
  BtcAddressBill,
  ChainConfig,
  ChainKey,
} from '@shared/api.interface';
import { BTC_CHAIN_CONFIG } from '@server/modules/chain/chain.config';
import type {
  ChainAdapter,
  ChainQueryOptions,
} from '@server/modules/chain/chain.interface';
import { QueryLogService } from '@server/modules/query-log/query-log.service';

import { BtcService } from './btc.service';

@Injectable()
export class BtcChainAdapter implements ChainAdapter {
  readonly key: ChainKey = 'btc';
  readonly config: ChainConfig = BTC_CHAIN_CONFIG;

  constructor(
    private readonly btcService: BtcService,
    private readonly queryLogService: QueryLogService,
  ) {}

  async getAddressBill(
    rawAddress: string,
    options: ChainQueryOptions = {},
  ): Promise<BtcAddressBill> {
    const forceRefresh = options.bypassCache === true;
    try {
      const bill = await this.btcService.getAddressBill(
        rawAddress,
        forceRefresh,
      );
      if (!forceRefresh) {
        await this.queryLogService.recordQuery({
          address: bill.address,
          success: true,
          fundedSat: bill.chainStats.fundedSat,
          spentSat: bill.chainStats.spentSat,
          txCount: bill.chainStats.txCount,
          ipMasked: options.ipMasked ?? '',
        });
      }
      return bill;
    } catch (error) {
      if (!forceRefresh) {
        await this.queryLogService.recordQuery({
          address: rawAddress,
          success: false,
          fundedSat: 0,
          spentSat: 0,
          txCount: 0,
          ipMasked: options.ipMasked ?? '',
        });
      }
      throw error;
    }
  }
}
