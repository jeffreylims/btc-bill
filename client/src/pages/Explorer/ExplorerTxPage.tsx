import { Link, useParams } from 'react-router-dom';

import {
  ExplorerFieldGrid,
  type ExplorerField,
} from '@client/src/components/explorer/ExplorerFieldGrid';
import {
  ExplorerErrorState,
  ExplorerQuerySkeleton,
  ExplorerShell,
} from '@client/src/components/explorer/ExplorerShell';
import type { ExplorerScriptIo } from '@shared/explorer.interface';
import {
  formatBtc,
  formatBytes,
  formatDateTime,
  formatFee,
  formatFeeRate,
  formatInt,
  shortHash,
} from '@client/src/components/explorer/explorer-format';
import { getExplorerErrorMessage } from '@client/src/api/explorer';
import { useExplorerTx } from '@client/src/hooks/useExplorer';

const IoTable = ({
  title,
  rows,
  showSource,
}: {
  title: string;
  rows: ExplorerScriptIo[];
  showSource: boolean;
}) => (
  <section>
    <div className="mb-3 flex items-baseline justify-between gap-2">
      <h2 className="text-[15px] font-medium text-foreground">{title}</h2>
      <span className="text-[11px] text-muted-foreground">
        {rows.length} 项
      </span>
    </div>
    <div className="sheet overflow-x-auto">
      <table className="w-full min-w-[560px] border-collapse text-[12px]">
        <thead>
          <tr className="text-left text-[11px] text-muted-foreground">
            <th className="border-b border-border px-3 py-2.5 font-medium">
              地址
            </th>
            <th className="border-b border-border px-3 py-2.5 text-right font-medium">
              金额（BTC）
            </th>
            <th className="border-b border-border px-3 py-2.5 font-medium">
              脚本类型
            </th>
            {showSource ? (
              <th className="border-b border-border px-3 py-2.5 font-medium">
                来源
              </th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr
              key={`${row.prevTxid ?? 'out'}-${row.prevVout ?? index}-${index}`}
              className="hover:bg-muted/60"
            >
              <td className="border-b border-border px-3 py-2.5">
                {row.address ? (
                  <Link
                    to={`/explorer/address/${row.address}`}
                    className="tnum break-all text-primary hover:underline"
                  >
                    {row.address}
                  </Link>
                ) : (
                  <span className="text-muted-foreground">
                    无地址（OP_RETURN 等）
                  </span>
                )}
              </td>
              <td className="tnum whitespace-nowrap border-b border-border px-3 py-2.5 text-right">
                {formatBtc(row.valueSat)}
              </td>
              <td className="whitespace-nowrap border-b border-border px-3 py-2.5 text-muted-foreground">
                {row.scriptTypeLabel}
              </td>
              {showSource ? (
                <td className="border-b border-border px-3 py-2.5">
                  {row.isCoinbase ? (
                    <span className="text-[11px] text-muted-foreground">
                      新币发行（coinbase）
                    </span>
                  ) : row.prevTxid ? (
                    <Link
                      to={`/explorer/tx/${row.prevTxid}`}
                      className="tnum text-primary hover:underline"
                    >
                      {shortHash(row.prevTxid, 10, 6)}:{row.prevVout}
                    </Link>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </section>
);

const ExplorerTxPage = () => {
  const { id = '' } = useParams<{ id: string }>();
  const { data, isLoading, isError, error, refetch } = useExplorerTx(id);

  if (isLoading) {
    return (
      <ExplorerShell
        title="交易详情"
        subtitle="正在从公开节点读取这笔交易。"
        backTo="/explorer"
      >
        <div className="space-y-5">
          <ExplorerQuerySkeleton rows={4} />
          <ExplorerQuerySkeleton rows={4} />
        </div>
      </ExplorerShell>
    );
  }

  if (isError || !data) {
    return (
      <ExplorerShell title="交易详情" backTo="/explorer">
        <ExplorerErrorState
          message={getExplorerErrorMessage(
            error,
            '这笔交易没有加载下来，可能交易号填错了，或公开节点暂时不可用。',
          )}
          onRetry={() => void refetch()}
        />
      </ExplorerShell>
    );
  }

  const fields: ExplorerField[] = [
    {
      label: '交易号',
      value: <span className="tnum break-all">{data.txid}</span>,
      wide: true,
    },
    {
      label: '确认状态',
      value: data.confirmed
        ? `已确认，链上已有 ${formatInt(data.confirmations)} 次确认`
        : '待确认（还在内存池，尚未进入区块）',
    },
    {
      label: '所在区块',
      value:
        data.blockHeight === null ? (
          '还没进入区块'
        ) : (
          <Link
            to={`/explorer/block/${data.blockHeight}`}
            className="tnum text-primary hover:underline"
          >
            #{formatInt(data.blockHeight)}
          </Link>
        ),
    },
    { label: '区块时间', value: formatDateTime(data.blockTime) },
    {
      label: '可被替换（RBF）',
      value: data.rbf
        ? '这笔交易的输入带 RBF 信号，确认前可能被更高手续费的另一笔替换'
        : '未带 RBF 信号',
    },
    { label: '手续费', value: formatFee(data.feeSat) },
    { label: '费率', value: formatFeeRate(data.feeRate) },
    { label: '虚拟大小', value: `${formatInt(data.vsize)} vB` },
    { label: '大小 / Weight', value: `${formatBytes(data.size)} / ${formatInt(data.weight)}` },
    { label: '输入 / 输出', value: `${data.inputCount} / ${data.outputCount}` },
    {
      label: '输入合计',
      value:
        data.totalInputSat === null
          ? '—（coinbase 或来源信息缺失）'
          : `${formatBtc(data.totalInputSat)} BTC`,
    },
    { label: '输出合计', value: `${formatBtc(data.totalOutputSat)} BTC` },
  ];

  return (
    <ExplorerShell
      title="交易详情"
      subtitle={shortHash(data.txid, 20, 12)}
      backTo="/explorer"
    >
      <div className="mb-4 flex min-w-0 items-center gap-2 overflow-x-auto whitespace-nowrap">
        <span className="shrink-0 rounded-[2px] border border-border px-2 py-0.5 text-[11px] text-foreground">
          {data.confirmed ? '已确认' : '待确认'}
        </span>
        {data.rbf ? (
          <span className="shrink-0 rounded-[2px] border border-border px-2 py-0.5 text-[11px] text-status-pending">
            可被替换（RBF）
          </span>
        ) : null}
      </div>

      <ExplorerFieldGrid fields={fields} />

      <div className="mt-6 space-y-6">
        <IoTable title="输入（钱从哪来）" rows={data.inputs} showSource />
        <IoTable title="输出（钱到哪去）" rows={data.outputs} showSource={false} />
      </div>
    </ExplorerShell>
  );
};

export default ExplorerTxPage;
