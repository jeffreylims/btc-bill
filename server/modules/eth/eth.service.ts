import { Injectable } from '@nestjs/common';

import type { EthAddressBill } from '@shared/api.interface';

import { EvmBillService } from '@server/modules/evm/evm-bill.service';

import { ETH_EVM_PROFILE } from './eth.profile';

@Injectable()
export class EthService {
  constructor(private readonly evmBill: EvmBillService) {}

  getAddressBill(
    rawAddress: string,
    bypassCache = false,
  ): Promise<EthAddressBill> {
    return this.evmBill.getAddressBill(
      ETH_EVM_PROFILE,
      rawAddress,
      bypassCache,
    );
  }
}
