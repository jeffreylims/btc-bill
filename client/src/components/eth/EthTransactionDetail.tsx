import type { ReactNode } from 'react';
import type { EthTxItem } from '@shared/api.interface';
import { UniversalLink } from '@lark-apaas/client-toolkit/components/UniversalLink';
import { ExternalLink, TriangleAlert } from 'lucide-react';

import { formatBlockTime, shortenMiddle } from '@client/src/utils/btc';
import {
  formatEth,
  formatGasUsed,
  formatGwei,
} from '@client/src/utils/eth';
import {
  describeEthTx,
  ethConfirmationText,
  ethFeeOwnerText,
  ethTxAmountLabel,
  ethTxAmountText,
} from '@client/src/utils/eth-summary';
import { cn } from '@/lib/utils';

import DirectionBadge from '@client/src/components/btc/DirectionBadge';
import GlossaryTerm from '@client/src/components/btc/GlossaryTerm';

import EthStatusBadge from './EthStatusBadge';

interface EthTransactionDetailProps {
  tx: EthTxItem;
}

const AddressLink = ({
  address,
  isSelf,
  label,
}: {
  address: string;
  isSelf: boolean;
  label: string;
}) => (
  <div className="min-w-0">
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="text-[10px] text-muted-foreground">{label}</span>
      {isSelf ? (
        <span className="rounded-sm border border-primary/25 bg-accent px-1 py-0.5 text-[9px] text-primary">
          本地址
        </span>
      ) : null}
    </div>
    <UniversalLink
      to={`https://etherscan.io/address/${address}`}
      className="tnum mt-1 inline-flex max-w-full items-center gap-1 break-all text-[11px] text-primary underline-offset-4 hover:underline"
    >
      {shortenMiddle(address, 10, 8)}
      <ExternalLink className="size-3 shrink-0" />
    </UniversalLink>
  </div>
);

const Field = ({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) => (
  <div className="min-w-0">
    <p className="text-[10px] text-muted-foreground">{label}</p>
    <div className="mt-1 text-[11px] leading-5 text-foreground">{children}</div>
  </div>
);

const EthTransactionDetail = ({ tx }: EthTransactionDetailProps) => (
  <div className="space-y-4 rounded-md border border-border bg-background/60 p-4">
    <div className="flex flex-wrap items-start gap-2">
      <DirectionBadge direction={tx.direction} isCoinbase={false} />
      <EthStatusBadge isError={tx.isError} />
      <span className="tnum text-[11px] text-muted-foreground">
        {formatBlockTime(tx.blockTime)}（北京时间）
      </span>
    </div>

    <p
      className={cn(
        'text-[12px] leading-6',
        tx.isError ? 'text-destructive' : 'text-foreground',
      )}
    >
      {describeEthTx(tx)}
    </p>

    {tx.isError ? (
      <div className="flex items-start gap-2 rounded-sm border border-destructive/25 bg-destructive/5 px-3 py-2 text-[11px] leading-5 text-destructive">
        <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
        <p>
          <GlossaryTerm term="failed">交易失败</GlossaryTerm>
          ：转账金额没有生效；如果本地址是发送方，实际支付的{' '}
          <GlossaryTerm term="gas">gas</GlossaryTerm> 仍会从余额里扣掉。
        </p>
      </div>
    ) : null}

    <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
      <Field label="金额">
        <span className="tnum font-medium">{ethTxAmountText(tx)} ETH</span>
        <span className="ml-1.5 text-[10px] text-muted-foreground">
          {ethTxAmountLabel(tx)}
        </span>
      </Field>
      <Field label="gas 费">
        <span className="tnum font-medium">
          {formatEth(tx.gasFeeWei)} ETH
        </span>
        <span className="ml-1.5 text-[10px] text-muted-foreground">
          {ethFeeOwnerText(tx)}
        </span>
      </Field>
      <Field label="gasUsed × gasPrice">
        <span className="tnum">
          {formatGasUsed(tx.gasUsed)} × {formatGwei(tx.gasPriceWei)} Gwei
        </span>
      </Field>
      <Field label="区块高度">
        <span className="tnum">{tx.blockHeight.toLocaleString('zh-CN')}</span>
      </Field>
      <Field label="确认数">
        <span className="tnum">
          {ethConfirmationText(tx.confirmations)}
        </span>
      </Field>
      <Field label="nonce / 方法">
        <span className="tnum">
          {tx.nonce}
          {tx.methodId ? ` · ${tx.methodId}` : ' · 无方法标识'}
        </span>
      </Field>
    </div>

    <div className="grid gap-4 border-t border-dashed border-border pt-3 sm:grid-cols-2">
      <AddressLink
        address={tx.from}
        isSelf={tx.direction !== 'in'}
        label="发送方"
      />
      {tx.to ? (
        <AddressLink
          address={tx.to}
          isSelf={tx.direction !== 'out'}
          label="接收方"
        />
      ) : (
        <div className="min-w-0">
          <p className="text-[10px] text-muted-foreground">接收方</p>
          <p className="mt-1 text-[11px] leading-5 text-foreground">
            新合约（这笔交易创建了合约，没有普通接收地址）
          </p>
        </div>
      )}
    </div>

    <div className="border-t border-dashed border-border pt-3">
      <p className="text-[10px] text-muted-foreground">交易哈希</p>
      <UniversalLink
        to={`https://etherscan.io/tx/${tx.hash}`}
        className="tnum mt-1 inline-flex max-w-full items-center gap-1 break-all text-[11px] text-primary underline-offset-4 hover:underline"
      >
        {tx.hash}
        <ExternalLink className="size-3 shrink-0" />
      </UniversalLink>
    </div>
  </div>
);

export default EthTransactionDetail;
