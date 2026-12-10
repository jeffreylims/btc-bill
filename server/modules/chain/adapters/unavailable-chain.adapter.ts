import { HttpStatus } from '@nestjs/common';

import type {
  ChainAddressBill,
  ChainConfig,
  ChainKey,
} from '@shared/api.interface';
import { ResponseCode } from '@server/common/constants/api_response_code';
import { BusinessException } from '@server/common/interfaces/exception.interface';

import type { ChainAdapter } from '../chain.interface';

export abstract class UnavailableChainAdapter implements ChainAdapter {
  abstract readonly key: ChainKey;
  abstract readonly config: ChainConfig;

  async getAddressBill(): Promise<ChainAddressBill> {
    throw new BusinessException(
      ResponseCode.CHAIN_NOT_AVAILABLE,
      this.config.unavailableMessage,
      HttpStatus.SERVICE_UNAVAILABLE,
      JSON.stringify({ chain: this.key }),
    );
  }
}
