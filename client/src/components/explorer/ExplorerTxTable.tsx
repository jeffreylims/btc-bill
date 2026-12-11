import { Link } from 'react-router-dom';

import type { ExplorerTx } from '@shared/explorer.interface';

import {
  formatDateTime,
  formatFee,
  shortHash,
} from './explorer-format';

interface ExplorerTxTableProps {
  txs: ExplorerTx[];
  emptyText?: string;
}

export const ExplorerTxTable = ({
  txs,
  emptyText = '这里暂时没有可展示的交易。',
}: ExplorerTxTableProps) => {
  if (txs.length === 0) {
    return (
      <div className="sheet p-6 text-[13px] text-muted-foreground">
        {emptyText}
      </div>
    );
  }

  return (
    <div className="sheet overflow-x-auto">
      <table className="w-full min-w-[640px] border-collapse text-[12px]">
        <thead>
          <tr className="text-left text-[11px] text-muted-foreground">
            <th className="border-b border-border px-3 py-2.5 font-medium">
              交易号
            </th>
            <th className="border-b border-border px-3 py-2.5 font-medium">
              时间
            </th>
            <th className="border-b border-border px-3 py-2.5 font-medium">
              输入 / 输出
            </th>
            <th className="border-b border-border px-3 py-2.5 text-right font-medium">
              手续费
            </th>
            <th className="border-b border-border px-3 py-2.5 font-medium">
              状态
            </th>
          </tr>
        </thead>
        <tbody>
          {txs.map((tx) => (
            <tr key={tx.txid} className="hover:bg-muted/60">
              <td className="border-b border-border px-3 py-2.5">
                <Link
                  to={`/explorer/tx/${tx.txid}`}
                  className="tnum text-primary hover:underline"
                >
                  {shortHash(tx.txid, 10, 8)}
                </Link>
              </td>
              <td className="tnum whitespace-nowrap border-b border-border px-3 py-2.5 text-muted-foreground">
                {formatDateTime(tx.blockTime)}
              </td>
              <td className="tnum whitespace-nowrap border-b border-border px-3 py-2.5">
                {tx.inputCount} / {tx.outputCount}
              </td>
              <td className="tnum whitespace-nowrap border-b border-border px-3 py-2.5 text-right">
                {formatFee(tx.feeSat)}
              </td>
              <td className="whitespace-nowrap border-b border-border px-3 py-2.5">
                {tx.confirmed ? (
                  <span className="text-[11px] text-muted-foreground">
                    已确认 · {tx.confirmations.toLocaleString('en-US')} 次
                  </span>
                ) : (
                  <span className="text-[11px] text-status-pending">
                    待确认（还在内存池）
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
