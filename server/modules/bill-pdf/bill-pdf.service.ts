import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';

import type { ChainBillView } from '@shared/api.interface';

import { BillViewService } from '@server/modules/bill-view/bill-view.service';

import { scanFactualContent } from './bill-pdf.content-guard';
import { renderBillPdf } from './bill-pdf.renderer';

export interface BillPdfResult {
  buffer: Buffer;
  fileName: string;
  pages: number;
  truncated: boolean;
}

/**
 * PDF 只做排版：数字、笔数、方向、月度汇总全部来自 bill-view 的展示模型，
 * 本服务不做任何金额换算或二次统计。
 */
@Injectable()
export class BillPdfService {
  private readonly logger = new Logger('BillPdfService');

  constructor(private readonly billViewService: BillViewService) {}

  async render(
    chain: string,
    address: string,
    bypassCache: boolean,
    ipMasked: string,
  ): Promise<BillPdfResult> {
    const view: ChainBillView = await this.billViewService.getView(
      chain,
      address,
      bypassCache,
      ipMasked,
    );
    const rendered = await renderBillPdf(view);
    const scan = scanFactualContent(rendered.texts);
    if (!scan.ok) {
      this.logger.warn(
        JSON.stringify({
          event: 'bill.pdf_blocked',
          chain: view.chain,
          addressMask: `${view.address.slice(0, 6)}...${view.address.slice(-4)}`,
          hits: scan.hits,
        }),
      );
      throw new ServiceUnavailableException(
        '这份账单里有不适合导出的措辞，暂时不能生成 PDF，请在页面上继续查看。',
      );
    }
    return {
      buffer: rendered.buffer,
      fileName: `bill-${view.chain}-${view.address.slice(0, 6)}-${view.address.slice(-4)}.pdf`,
      pages: rendered.pages,
      truncated: rendered.truncated,
    };
  }
}
