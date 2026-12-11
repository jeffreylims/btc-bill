import { Controller, Get, Param, Query, Req, Res, UseGuards } from '@nestjs/common';
import type { Request, Response } from 'express';

import { BillRateLimitGuard } from '@server/common/guards/bill-rate-limit.guard';
import { getClientIp, maskIp } from '@server/common/utils/client-ip';
import { ApiKeyGuard } from '@server/modules/api-key/api-key.guard';

import { BillPdfService, type BillPdfResult } from './bill-pdf.service';

const sendPdf = async (
  service: BillPdfService,
  chain: string,
  address: string,
  refresh: string | undefined,
  req: Request,
  res: Response,
): Promise<void> => {
  const result: BillPdfResult = await service.render(
    chain,
    address,
    refresh === '1',
    maskIp(getClientIp(req)),
  );
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="${result.fileName}"`,
  );
  res.setHeader('Content-Length', String(result.buffer.length));
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Bill-Pdf-Pages', String(result.pages));
  res.setHeader('X-Bill-Pdf-Truncated', String(result.truncated));
  res.end(result.buffer);
};

@Controller('api/v1/chain')
export class BillPdfController {
  constructor(private readonly billPdfService: BillPdfService) {}

  @UseGuards(ApiKeyGuard, BillRateLimitGuard)
  @Get(':chain/address/:address/bill.pdf')
  async download(
    @Param('chain') chain: string,
    @Param('address') address: string,
    @Query('refresh') refresh: string | undefined,
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    await sendPdf(this.billPdfService, chain, address, refresh, req, res);
  }
}

@Controller('api/chain')
export class LegacyBillPdfController {
  constructor(private readonly billPdfService: BillPdfService) {}

  @UseGuards(ApiKeyGuard, BillRateLimitGuard)
  @Get(':chain/address/:address/bill.pdf')
  async download(
    @Param('chain') chain: string,
    @Param('address') address: string,
    @Query('refresh') refresh: string | undefined,
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    await sendPdf(this.billPdfService, chain, address, refresh, req, res);
  }
}
