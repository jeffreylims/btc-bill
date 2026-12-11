import { Injectable } from '@nestjs/common';

import type { EthAddressBill } from '@shared/api.interface';

import { EvmBillService } from '@server/modules/evm/evm-bill.service';

import { BSC_EVM_PROFILE } from './bsc.profile';

@Injectable()
export class BscService {
  constructor(private readonly evmBill: EvmBillService) {}

  getAddressBill(
    rawAddress: string,
    bypassCache = false,
  ): Promise<EthAddressBill> {
    return this.evmBill.getAddressBill(
      BSC_EVM_PROFILE,
      rawAddress,
      bypassCache,
    );
  }
}
