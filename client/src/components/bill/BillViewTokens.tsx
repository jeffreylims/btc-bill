import type {
  FailureSource,
  TokenAsset,
  TokenFlow,
  TokenTx,
  TokenTxKind,
} from '@shared/api.interface';
import { Inbox, AlertTriangle } from 'lucide-react';

const KIND_LABEL: Record<TokenTxKind, string> = {
  in: '转入',
  out: '转出',
  approve: '授权',
  failed: '失败',
};

const SOURCE_LABEL: Record<FailureSource, string> = {
  onchain: '链上重放',
  unavailable: '链上结果未取到',
  heuristic: '方法名推测',
};

function formatFiat(value: number, currency: 'USD' | 'CNY'): string {
  return new Intl.NumberFormat('zh-CN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(value);
}

const KIND_TONE: Record<TokenTxKind, string> = {
  in: 'text-green-600',
  out: 'text-red-600',
  approve: 'text-amber-600',
  failed: 'text-muted-foreground',
};

function formatTime(blockTime: number): string {
  if (!blockTime) {
    return '待确认';
  }
  const d = new Date(blockTime * 1000);
  if (Number.isNaN(d.getTime())) {
    return '—';
  }
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function shortHash(value: string): string {
  if (value.length <= 16) {
    return value;
  }
  return `${value.slice(0, 8)}…${value.slice(-6)}`;
}

function AssetRow({ asset }: { asset: TokenAsset }) {
  const fiat =
    asset.usd === null
      ? '—'
      : `${formatFiat(asset.usd, 'USD')}${asset.cny !== null ? ` · ${formatFiat(asset.cny, 'CNY')}` : ''}`;
  return (
    <tr className="border-b border-border/70 align-top">
      <td className="py-3 pr-2">
        <p className="text-[12px] font-medium text-foreground">{asset.name}</p>
        <p className="text-[10px] text-muted-foreground">{asset.symbol}</p>
      </td>
      <td className="py-3 pl-2 text-right">
        <p className="tnum break-all text-[12px] font-semibold leading-4 text-foreground">
          {asset.display}
        </p>
      </td>
      <td className="hidden py-3 pl-3 md:table-cell">
        <p className="tnum break-all text-[10px] leading-4 text-muted-foreground">
          {asset.contractAddress}
        </p>
      </td>
      <td className="py-3 pl-3 text-right">
        <p className="tnum text-[11px] leading-4 text-foreground">{fiat}</p>
        {asset.fiatNote ? (
          <p className="mt-0.5 text-[10px] leading-4 text-muted-foreground">
            {asset.fiatNote}
          </p>
        ) : null}
      </td>
    </tr>
  );
}

function TokenTxRow({ tx }: { tx: TokenTx }) {
  return (
    <div className="border-b border-border/70 py-3 last:border-b-0">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <div className="flex min-w-0 items-center gap-2">
          <span className={`text-[11px] font-semibold ${KIND_TONE[tx.kind]}`}>
            {KIND_LABEL[tx.kind]}
          </span>
          <span className="tnum break-all text-[12px] text-foreground">
            {tx.amountDisplay} {tx.tokenSymbol}
          </span>
        </div>
        <span className="tnum text-[10px] text-muted-foreground">
          {formatTime(tx.blockTime)}
        </span>
      </div>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <p className="tnum break-all text-[10px] leading-4 text-muted-foreground">
          对手方：{tx.counterparty ?? '接口不提供'}
        </p>
        <p className="tnum text-[10px] text-muted-foreground">
          {shortHash(tx.hash)}
        </p>
      </div>
      {tx.failure ? (
        <div className="mt-2 border-l-2 border-primary/60 pl-3">
          <div className="flex items-center gap-2">
            <p className="text-[11px] font-semibold text-primary">
              {tx.failure.title}
            </p>
            <span className="rounded-full border border-border/70 px-1.5 py-0.5 text-[10px] leading-3 text-muted-foreground">
              {SOURCE_LABEL[tx.failure.source]}
            </span>
          </div>
          <p className="mt-0.5 text-[11px] leading-5 text-foreground">
            {tx.failure.reason}
          </p>
          {tx.failure.why ? (
            <p className="mt-0.5 text-[11px] leading-5 text-muted-foreground">
              {tx.failure.why}
            </p>
          ) : null}
          {tx.failure.action ? (
            <p className="mt-0.5 text-[11px] leading-5 text-muted-foreground">
              {tx.failure.action}
            </p>
          ) : null}
          {tx.failure.evidence.length > 0 ? (
            <ul className="mt-1.5 space-y-0.5">
              {tx.failure.evidence.map((line) => (
                <li
                  key={line}
                  className="tnum break-all text-[10px] leading-4 text-muted-foreground"
                >
                  {line}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

const ORDER: TokenTxKind[] = ['in', 'out', 'approve', 'failed'];

const BillViewTokens = ({ tokens }: { tokens: TokenFlow }) => {
  if (tokens.state === 'unavailable') {
    return (
      <section className="pt-6">
        <div className="flex items-start gap-2.5 border border-dashed border-border px-4 py-4">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-status-pending" />
          <div>
            <p className="text-[12px] font-medium text-foreground">代币数据暂未取到</p>
            <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
              {tokens.emptyText}
            </p>
          </div>
        </div>
      </section>
    );
  }

  if (tokens.state === 'empty' || tokens.assets.length === 0) {
    return (
      <section className="pt-6">
        <div className="flex items-start gap-2.5 border border-dashed border-border px-4 py-4">
          <Inbox className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <div>
            <p className="text-[12px] font-medium text-foreground">没有代币持仓</p>
            <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
              {tokens.emptyText}
            </p>
          </div>
        </div>
      </section>
    );
  }

  const grouped = ORDER.map((kind) => ({
    kind,
    rows: tokens.transactions.filter((tx: TokenTx) => tx.kind === kind),
  })).filter((group) => group.rows.length > 0);

  return (
    <section className="pt-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-border pb-2.5">
        <h3 className="font-display text-[15px] font-semibold">代币资产</h3>
        <p className="tnum text-[11px] text-muted-foreground">
          {tokens.assets.length} 种持仓 · 按参考估值排序
        </p>
      </div>

      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[560px] border-collapse">
          <thead>
            <tr className="border-b border-border text-[10px] text-muted-foreground">
              <th className="pb-1.5 pr-2 text-left font-medium">代币</th>
              <th className="pb-1.5 pl-2 text-right font-medium">余额</th>
              <th className="hidden pb-1.5 pl-3 text-left font-medium md:table-cell">
                合约地址
              </th>
              <th className="pb-1.5 pl-3 text-right font-medium">参考估值</th>
            </tr>
          </thead>
          <tbody>
            {tokens.assets.map((asset: TokenAsset) => (
              <AssetRow key={asset.contractAddress} asset={asset} />
            ))}
          </tbody>
        </table>
      </div>

      {grouped.length > 0 ? (
        <div className="mt-5">
          <h3 className="font-display text-[15px] font-semibold">代币流水</h3>
          <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
            转入、转出、授权、失败分开列示；代币金额不计入主币到账与扣款。
          </p>
          <div className="mt-3 space-y-3">
            {grouped.map((group) => (
              <div key={group.kind}>
                <p className={`text-[11px] font-semibold ${KIND_TONE[group.kind]}`}>
                  {KIND_LABEL[group.kind]} · {group.rows.length} 笔
                </p>
                <div className="mt-1">
                  {group.rows.map((tx: TokenTx) => (
                    <TokenTxRow key={tx.hash} tx={tx} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
};

export default BillViewTokens;
