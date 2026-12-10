import type { AccountAddressBill } from '@shared/api.interface';
import { formatGeneratedAt } from '@client/src/utils/btc';

interface AccountBillDocumentPanelProps {
  bill: AccountAddressBill;
  billText: string;
}

const AccountBillDocumentPanel = ({
  bill,
  billText,
}: AccountBillDocumentPanelProps) => (
  <section className="receipt-edge overflow-hidden rounded-lg border border-border bg-card">
    <div className="border-b border-dashed border-border px-4 py-3">
      <p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
        {bill.symbol} 链上账单
      </p>
      <p className="tnum mt-1 break-all text-[11px] leading-5 text-foreground">
        {bill.address}
      </p>
      <p className="mt-1 text-[10px] text-muted-foreground">
        生成于 {formatGeneratedAt(bill.generatedAt)}（北京时间）
      </p>
    </div>
    <pre className="max-h-[60vh] overflow-auto whitespace-pre-wrap break-words px-4 py-4 font-mono text-[11px] leading-6 text-foreground">
      {billText}
    </pre>
  </section>
);

export default AccountBillDocumentPanel;
