import {
  BadRequestException,
  HttpException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';

import type { AddressVerdict } from '@shared/api.interface';
import { ChainRegistryService } from '@server/modules/chain/chain.registry';

import { VERDICT_RULES_CONFIG } from './verdict.config';
import { toVerdictInput } from './verdict.mapper';
import {
  createUnknownVerdict,
  evaluateVerdict,
} from './verdict.rules';

@Injectable()
export class VerdictService {
  private readonly logger = new Logger(VerdictService.name);

  constructor(
    private readonly chainRegistry: ChainRegistryService,
  ) {}

  async getVerdict(
    chain: string,
    address: string,
  ): Promise<AddressVerdict> {
    const adapter = this.chainRegistry.getAdapter(chain);
    if (adapter.config.available === false) {
      throw new ServiceUnavailableException(
        adapter.config.unavailableMessage || '这条链暂时没有开放',
      );
    }

    try {
      const bill = await adapter.getAddressBill(address);
      const input = toVerdictInput(bill);
      if (input === null) {
        return createUnknownVerdict(VERDICT_RULES_CONFIG);
      }
      return evaluateVerdict(input, VERDICT_RULES_CONFIG);
    } catch (error: unknown) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      if (error instanceof HttpException && error.getStatus() === 400) {
        throw error;
      }
      this.logger.warn(
        `${chain} 地址结论计算失败：${this.describeError(error)}`,
      );
      return createUnknownVerdict(VERDICT_RULES_CONFIG);
    }
  }

  private describeError(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
  }
}
