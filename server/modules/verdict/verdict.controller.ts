import { Controller, Get, Query } from '@nestjs/common';

import type { AddressVerdict } from '@shared/api.interface';

import { VerdictQueryDto } from './verdict.dto';
import { VerdictService } from './verdict.service';

@Controller('api/verdict')
export class VerdictController {
  constructor(private readonly verdictService: VerdictService) {}

  @Get()
  async getVerdict(
    @Query() query: VerdictQueryDto,
  ): Promise<AddressVerdict> {
    return this.verdictService.getVerdict(query.chain, query.address);
  }
}
