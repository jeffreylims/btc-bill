import type { ReactNode } from 'react';
import { UniversalLink } from '@lark-apaas/client-toolkit/components/UniversalLink';
import { ExternalLink } from 'lucide-react';

import type { AccountAddressBill, AccountTxItem } from '@shared/api.interface';
import {
  formatAtomic,
  resolvedExplorerUrl,
} from '@client/src/utils/account';
import {
  accountConfirmationText,
  accountFeeDetailText,
  accountFeeOwnerText,
  accountTxAmountLabel,
  describeAccountTx,
} from '@client/src/utils/account-summary';

import AccountStatusBadge from './AccountStatusBadge';

interface AccountTransactionDetailProps {
  tx: AccountTxItem;
  bill: AccountAddressBill;
}

const Field = ({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) => (
  <div className="min-w-0">
    <p className="text-[10px] text-muted-foreground">{label}</p>
    <div className="mt-0.5 break-all text-[11px] leading-5 text-foreground">
      {children}
    </div>
  </div>
);

const AccountTransactionDetail = ({
  tx,
  bill,
}: AccountTransactionDetailProps) => {
  const explorerUrl = resolvedExplorerUrl(bill.explorerTxUrlTemplate, tx.hash);
  const feeDetail = accountFeeDetailText(tx, bill);

  return (
    <div className="rounded-md border border-border bg-muted/30 p-3.5 text-[11px] md:p-4">
      <div className="flex flex-wrap items-center gap-1.5">
        <AccountStatusBadge tx={tx} />
        <span className="text-muted-foreground">{tx.statusText}</span>
        <span className="text-muted-foreground">
          {accountConfirmationText(tx.confirmations)}
        </span>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <Field label="金额口径">
          {accountTxAmountLabel(tx, bill.feeLabel)}
        </Field>
        <Field label={`${bill.feeLabel}承担`}>
          {accountFeeOwnerText(tx, bill.feeLabel)}
        </Field>
        <Field label={bill.tipLabel}>{tx.blockHeight}</Field>
        <Field label={`${bill.feeLabel}明细`}>
          {formatAtomic(tx.feeAtomic, bill.decimals)} {bill.symbol}
          {feeDetail ? `（${feeDetail}）` : ''}
        </Field>
        <Field label="发送方">{tx.from ?? '接口不提供'}</Field>
        <Field label="接收方">{tx.to ?? '接口不提供'}</Field>
        {tx.contractAddress ? (
          <Field label="合约/程序地址">{tx.contractAddress}</Field>
        ) : null}
        {tx.failureReason ? (
          <Field label="失败原因">
            <span className="text-status-expense">{tx.failureReason}</span>
          </Field>
        ) : null}
      </div>

      <div className="mt-3 rounded-md border border-dashed border-border bg-card px-3 py-2.5 text-[11px] leading-5 text-foreground">
        <span className="text-muted-foreground">白话：</span>
        {describeAccountTx(tx, bill)}
      </div>

      <div className="mt-3 border-t border-dashed border-border pt-3">
        <p className="text-[10px] text-muted-foreground">交易哈希</p>
        {explorerUrl ? (
          <UniversalLink
            to={explorerUrl}
            className="tnum mt-1 inline-flex max-w-full items-center gap-1 break-all text-[11px] text-primary underline-offset-4 hover:underline"
          >
            {tx.hash}
            <ExternalLink className="size-3 shrink-0" />
          </UniversalLink>
        ) : (
          <p className="tnum mt-1 break-all text-[11px] text-foreground">
            {tx.hash}
          </p>
        )}
      </div>
    </div>
  );
};

export default AccountTransactionDetail;
