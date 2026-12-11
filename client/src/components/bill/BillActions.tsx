import { useState } from 'react';
import { Download, FileDown, FileText } from 'lucide-react';
import { toast } from 'sonner';

import type { ViewDocument } from '@shared/api.interface';
import { downloadBillPdf } from '@client/src/api/btc';
import { Button } from '@client/src/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@client/src/components/ui/dialog';

import BillViewDocument from './BillViewDocument';

interface BillActionsProps {
  document: ViewDocument;
  chain: string;
  address: string;
  compact?: boolean;
}

const downloadCsv = (doc: ViewDocument): void => {
  try {
    // 补 UTF-8 BOM：Excel 识别带 BOM 的 UTF-8，否则中文会乱码
    const blob = new Blob([`\uFEFF${doc.csvContent}`], {
      type: 'text/csv;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const anchor = window.document.createElement('a');
    anchor.href = url;
    anchor.download = doc.csvFileName;
    window.document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast.success('CSV 已开始下载');
  } catch {
    toast.error('导出失败，请稍后重试');
  }
};

const BillActions = ({ document, chain, address, compact }: BillActionsProps) => {
  const [pdfPending, setPdfPending] = useState(false);

  const downloadPdf = async (): Promise<void> => {
    setPdfPending(true);
    try {
      const result = await downloadBillPdf(chain, address);
      const url = URL.createObjectURL(result.blob);
      const anchor = window.document.createElement('a');
      anchor.href = url;
      anchor.download = result.fileName;
      anchor.click();
      URL.revokeObjectURL(url);
      toast.success(
        result.truncated
          ? 'PDF 已开始下载：内容较多，只印到第 3 页，完整明细见页面'
          : 'PDF 已开始下载',
      );
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : 'PDF 生成失败，请稍后重试');
    } finally {
      setPdfPending(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Dialog>
        <DialogTrigger asChild>
          <Button type="button" size={compact ? 'sm' : 'default'}>
            <FileText className="size-4" />
            查看账单文档
          </Button>
        </DialogTrigger>
        <DialogContent className="max-w-[720px]">
          <DialogHeader>
            <DialogTitle>{document.title}</DialogTitle>
            <DialogDescription>
              可复制文本或导出 CSV，内容与页面数据一致。
            </DialogDescription>
          </DialogHeader>
          <BillViewDocument document={document} />
        </DialogContent>
      </Dialog>
      <Button
        type="button"
        variant="outline"
        size={compact ? 'sm' : 'default'}
        onClick={() => void downloadPdf()}
        disabled={pdfPending}
      >
        <FileDown className="size-4" />
        {pdfPending ? '正在生成 PDF' : '导出 PDF'}
      </Button>
      <Button
        type="button"
        variant="outline"
        size={compact ? 'sm' : 'default'}
        onClick={() => downloadCsv(document)}
      >
        <Download className="size-4" />
        导出 CSV
      </Button>
    </div>
  );
};

export default BillActions;
