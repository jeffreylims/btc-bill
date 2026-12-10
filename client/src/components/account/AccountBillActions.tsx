import { useState } from 'react';
import { Download, FileText } from 'lucide-react';
import { toast } from 'sonner';

import type { AccountAddressBill } from '@shared/api.interface';
import { Button } from '@client/src/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@client/src/components/ui/dialog';
import CopyButton from '@client/src/components/btc/CopyButton';
import { downloadAccountBillCsv } from '@client/src/utils/account-bill-document';

import AccountBillDocumentPanel from './AccountBillDocumentPanel';

interface AccountBillActionsProps {
  bill: AccountAddressBill;
  billText: string;
}

const AccountBillActions = ({ bill, billText }: AccountBillActionsProps) => {
  const [open, setOpen] = useState(false);

  const handleExport = (): void => {
    downloadAccountBillCsv(bill);
    toast.success('账单 CSV 已导出');
  };

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <CopyButton value={billText} label="复制账单" />
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="rounded-full"
        onClick={handleExport}
      >
        <Download className="size-4" />
        导出 CSV
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="rounded-full"
          >
            <FileText className="size-4" />
            账单文档
          </Button>
        </DialogTrigger>
        <DialogContent className="max-w-3xl gap-0 overflow-hidden rounded-[22px] p-0">
          <DialogHeader className="border-b border-border/60 px-5 py-4 text-left">
            <DialogTitle className="text-base">
              {bill.symbol} 账单文档
            </DialogTitle>
            <DialogDescription className="text-[11px] leading-5">
              先看每月收付，再逐笔核对；可以复制文本或导出 CSV。
            </DialogDescription>
          </DialogHeader>
          <div className="p-4">
            <AccountBillDocumentPanel bill={bill} billText={billText} />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AccountBillActions;
