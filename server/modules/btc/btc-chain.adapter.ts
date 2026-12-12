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

import { BtcService } from './btc.service';

@Injectable()
export class BtcChainAdapter implements ChainAdapter {
  readonly key: ChainKey = 'btc';
  readonly config: ChainConfig = BTC_CHAIN_CONFIG;

  constructor(private readonly btcService: BtcService) {}

  async getAddressBill(
    rawAddress: string,
    options: ChainQueryOptions = {},
  ): Promise<BtcAddressBill> {
    const forceRefresh = options.bypassCache === true;
    // 隐私口径：前台查询不落库，不写地址历史。
    return this.btcService.getAddressBill(rawAddress, forceRefresh);
  }
}
