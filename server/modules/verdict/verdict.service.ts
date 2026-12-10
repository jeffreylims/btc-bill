import {
  HttpException,
  Injectable,
  Logger,
} from '@nestjs/common';

import type { AddressVerdict } from '@shared/api.interface';
import { BillViewService } from '@server/modules/bill-view/bill-view.service';

import { createUnknownVerdict } from './verdict.rules';

@Injectable()
export class VerdictService {
  private readonly logger = new Logger(VerdictService.name);

  constructor(private readonly billViewService: BillViewService) {}

  async getVerdict(
    chain: string,
    address: string,
  ): Promise<AddressVerdict> {
    try {
      const view = await this.billViewService.getView(chain, address);
      return {
        verdict: view.conclusion.verdict,
        headline: view.conclusion.headline,
        reasons: view.conclusion.reasons,
        dataCompleteness: view.conclusion.dataCompleteness,
      };
    } catch (error: unknown) {
      if (error instanceof HttpException && error.getStatus() === 400) {
        throw error;
      }
      this.logger.warn(
        `${chain} 地址结论计算失败：${this.describeError(error)}`,
      );
      return createUnknownVerdict();
    }
  }

  private describeError(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
  }
}
