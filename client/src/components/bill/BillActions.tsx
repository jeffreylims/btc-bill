import { Download, FileText } from 'lucide-react';
import { toast } from 'sonner';

import type { ViewDocument } from '@shared/api.interface';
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
  compact?: boolean;
}

const downloadCsv = (doc: ViewDocument): void => {
  try {
    const blob = new Blob([doc.csvContent], {
      type: 'text/csv;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const anchor = window.document.createElement('a');
    anchor.href = url;
    anchor.download = doc.csvFileName;
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success('CSV 已开始下载');
  } catch {
    toast.error('导出失败，请稍后重试');
  }
};

const BillActions = ({ document, compact }: BillActionsProps) => (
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
      onClick={() => downloadCsv(document)}
    >
      <Download className="size-4" />
      导出 CSV
    </Button>
  </div>
);

export default BillActions;
