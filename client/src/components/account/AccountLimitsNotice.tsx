import { Info } from 'lucide-react';

import type { AccountAddressBill } from '@shared/api.interface';

interface AccountLimitsNoticeProps {
  bill: AccountAddressBill;
}

const AccountLimitsNotice = ({ bill }: AccountLimitsNoticeProps) => (
  <section className="rounded-lg border border-dashed border-border bg-muted/40 px-4 py-3 md:px-5">
    <div className="flex items-start gap-2">
      <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <div className="min-w-0 space-y-1.5 text-[11px] leading-5 text-muted-foreground">
        <p>
          数据来自 {bill.dataSourceName} 的公开接口（免 key），余额是地址当前的全量
          {bill.symbol} 主币余额；交易明细通常最多返回最近 50 笔。
        </p>
        {bill.scopeNotes.map((note: string) => (
          <p key={note}>{note}</p>
        ))}
        {bill.truncated ? (
          <p className="font-medium text-foreground">
            这个地址还有更早的交易没拉下来，本页只展示最近 50 笔。
          </p>
        ) : null}
      </div>
    </div>
  </section>
);

export default AccountLimitsNotice;
