import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { Request } from 'express';

import type {
  BillShareView,
  CreateBillShareResult,
} from '@shared/api.interface';
import { BillRateLimitGuard } from '@server/common/guards/bill-rate-limit.guard';
import { getClientIp, maskIp } from '@server/common/utils/client-ip';
import { ApiKeyGuard } from '@server/modules/api-key/api-key.guard';

import { CreateBillShareDto } from './dto/create-bill-share.dto';
import { BillShareService } from './share.service';

@Controller('api/v1/shares')
export class BillShareController {
  constructor(private readonly shareService: BillShareService) {}

  @UseGuards(ApiKeyGuard, BillRateLimitGuard)
  @Post()
  async createShare(
    @Body() dto: CreateBillShareDto,
  ): Promise<CreateBillShareResult> {
    return this.shareService.create(dto);
  }

  /** 只读分享页取数：每次打开计数 +1，失效返回 404 且不带账单内容 */
  @Get(':token')
  @Header('X-Robots-Tag', 'noindex')
  @Header('Cache-Control', 'no-store')
  async getSharedBill(
    @Param('token') token: string,
    @Req() req: Request,
  ): Promise<BillShareView> {
    return this.shareService.resolveShare(
      token,
      maskIp(getClientIp(req)),
    );
  }
}
