import { UniversalLink } from '@lark-apaas/client-toolkit/components/UniversalLink';
import type { BtcTxAddress, BtcTxItem } from '@shared/api.interface';
import { formatBlockTime, formatBtc, shortenMiddle } from '@client/src/utils/btc';
import {
  confirmationText,
  describeTx,
  feeOwnerText,
  formatTxAmount,
  txAmountClass,
  txAmountLabel,
} from '@client/src/utils/tx-summary';
import { cn } from '@/lib/utils';

import AddressTypeTag from './AddressTypeTag';
import CopyButton from './CopyButton';
import GlossaryTerm from './GlossaryTerm';

interface TransactionDetailProps {
  tx: BtcTxItem;
}

interface AddressListProps {
  title: string;
  emptyText: string;
  items: BtcTxAddress[];
}

const AddressList = ({ title, emptyText, items }: AddressListProps) => (
  <section className="min-w-0">
    <h4 className="text-[11px] font-medium text-muted-foreground">
      {title}
    </h4>
    {items.length === 0 ? (
      <p className="mt-2 text-[11px] text-muted-foreground">{emptyText}</p>
    ) : (
      <ul className="mt-1.5 max-h-48 divide-y divide-border/60 overflow-y-auto rounded-md border border-border/70 bg-card/60">
        {items.map((item: BtcTxAddress) => (
          <li
            key={item.address}
            className="flex items-start justify-between gap-2 px-2.5 py-2"
          >
            <div className="min-w-0">
              <p className="tnum break-all text-[11px] leading-5 text-foreground">
                {item.address}
              </p>
              <div className="mt-1">
                <AddressTypeTag type={item.type} isSelf={item.isSelf} />
              </div>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1">
              <span className="tnum text-[11px] text-foreground">
                {formatBtc(item.valueSat)} BTC
              </span>
              <CopyButton
                value={item.address}
                size="icon"
                variant="ghost"
                className="size-6"
              />
            </div>
          </li>
        ))}
      </ul>
    )}
  </section>
);

const TransactionDetail = ({ tx }: TransactionDetailProps) => (
  <div className="rounded-md border border-border bg-background/70 p-3 md:p-4">
    <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-[11px] md:grid-cols-4">
      <div>
        <dt className="text-muted-foreground">实际金额</dt>
        <dd
          className={cn(
            'tnum mt-1 text-[12px] font-medium',
            txAmountClass(tx.direction),
          )}
        >
          {formatTxAmount(tx)} BTC
          <span className="ml-1 font-normal text-muted-foreground">
            {txAmountLabel(tx)}
          </span>
        </dd>
      </div>
      <div>
        <dt className="text-muted-foreground">
          <GlossaryTerm term="fee">手续费</GlossaryTerm>
        </dt>
        <dd className="tnum mt-1 text-[12px] text-foreground">
          {formatBtc(tx.feeSat)} BTC
          <span className="ml-1 block text-[10px] text-muted-foreground">
            {feeOwnerText(tx)}
          </span>
        </dd>
      </div>
      <div>
        <dt className="text-muted-foreground">
          <GlossaryTerm term="confirmations">确认数</GlossaryTerm>
        </dt>
        <dd className="mt-1 text-[12px] text-foreground">
          {confirmationText(tx.confirmations)}
        </dd>
      </div>
      <div>
        <dt className="text-muted-foreground">区块高度</dt>
        <dd className="tnum mt-1 text-[12px] text-foreground">
          {tx.blockHeight === null
            ? '还没上链'
            : tx.blockHeight.toLocaleString('zh-CN')}
        </dd>
      </div>
      <div>
        <dt className="text-muted-foreground">区块时间</dt>
        <dd className="tnum mt-1 text-[12px] text-foreground">
          {formatBlockTime(tx.blockTime)}
        </dd>
      </div>
      <div>
        <dt className="text-muted-foreground">净变化</dt>
        <dd className="tnum mt-1 text-[12px] text-foreground">
          {tx.netSat > 0 ? '+' : ''}
          {formatBtc(tx.netSat)} BTC
        </dd>
      </div>
      {tx.isCoinbase || tx.rbfSignaled ? (
        <div className="col-span-2">
          <dt className="text-muted-foreground">状态说明</dt>
          <dd className="mt-1 text-[11px] leading-5 text-foreground">
            {describeTx(tx, false)}
          </dd>
        </div>
      ) : null}
      <div className="col-span-2">
        <dt className="text-muted-foreground">交易哈希</dt>
        <dd className="mt-1 flex items-start gap-1.5">
          <UniversalLink
            to={`https://mempool.space/tx/${tx.txid}`}
            className="tnum min-w-0 break-all text-[11px] text-primary underline-offset-4 hover:underline"
          >
            {shortenMiddle(tx.txid, 12, 8)}
          </UniversalLink>
          <CopyButton
            value={tx.txid}
            size="icon"
            variant="ghost"
            className="size-6 shrink-0"
          />
        </dd>
      </div>
    </dl>

    <div className="mt-4 grid gap-4 border-t border-border/70 pt-3 md:grid-cols-2">
      <AddressList
        title={`输入地址（资金来源，${tx.inputAddresses.length} 个）`}
        emptyText="这笔交易没有可展示的输入地址。"
        items={tx.inputAddresses}
      />
      <AddressList
        title={`输出地址（资金去向，${tx.outputAddresses.length} 个）`}
        emptyText="这笔交易没有可展示的输出地址。"
        items={tx.outputAddresses}
      />
    </div>
  </div>
);

export default TransactionDetail;
