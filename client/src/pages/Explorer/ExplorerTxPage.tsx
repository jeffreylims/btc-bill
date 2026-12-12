import { useEffect } from 'react';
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
import type { ExplorerScriptIo, ExplorerTxType } from '@shared/explorer.interface';
import {
  formatBtc,
  formatBytes,
  formatDateTime,
  formatFee,
  formatFeeRate,
  formatInt,
  shortHash,
} from '@client/src/components/explorer/explorer-format';
import { exploreErrorText } from '@client/src/api/explorer';
import { useExplorerTx } from '@client/src/hooks/useExplorer';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@client/src/components/ui/accordion';

/** 交易意图标题配色：入账/奖励用绿，自转找零用琥珀 */
const TONE_BY_TYPE: Record<ExplorerTxType, string> = {
  mining: 'text-green-600',
  'self-transfer': 'text-amber-600',
  transfer: 'text-green-600',
};

/** 待确认轮询间隔：10 秒 */
const POLL_INTERVAL_MS = 10_000;

const IoTable = ({
  rows,
  showSource,
}: {
  rows: ExplorerScriptIo[];
  showSource: boolean;
}) => (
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
);

const ExplorerTxPage = () => {
  const { id = '' } = useParams<{ id: string }>();
  const { data, isLoading, isError, error, refetch } = useExplorerTx(id);

  // 待确认交易：每 10 秒重取一次；已确认或组件卸载即清除定时器。
  // 仅用前端轮询，不引入 WebSocket / SSE。
  const confirmed = data?.confirmed === true;
  useEffect(() => {
    if (!data || confirmed) {
      return;
    }
    const timer = setInterval(() => {
      void refetch();
    }, POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [data, confirmed, refetch]);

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
          message={exploreErrorText(error, '交易')}
          onRetry={() => void refetch()}
        />
      </ExplorerShell>
    );
  }

  const amountHint =
    data.txType === 'mining'
      ? '新币发行奖励'
      : data.txType === 'self-transfer'
        ? '自转找零合计'
        : '输出合计（到账总额）';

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

      <section className="mb-5">
        <h1
          className={`text-2xl font-semibold leading-snug ${TONE_BY_TYPE[data.txType]}`}
        >
          {data.humanReadable}
        </h1>
        <p className="mt-2 text-sm">
          {data.confirmed ? (
            <span className="text-green-600">交易已确认</span>
          ) : (
            <span className="text-status-pending">交易正在等待确认...</span>
          )}
        </p>
      </section>

      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="surface-inset p-4">
          <div className="text-[11px] text-muted-foreground">转账金额</div>
          <div className="tnum mt-1 text-[22px] leading-snug text-foreground">
            {formatBtc(data.totalOutputSat)}{' '}
            <span className="text-[13px]">BTC</span>
          </div>
          <div className="mt-1 text-[11px] text-muted-foreground">
            {amountHint}
          </div>
        </div>
        <div className="surface-inset p-4">
          <div className="text-[11px] text-muted-foreground">手续费</div>
          <div className="tnum mt-1 text-[22px] leading-snug text-foreground">
            {formatFee(data.feeSat)}
          </div>
          <div className="mt-1 text-[11px] text-muted-foreground">
            {formatFeeRate(data.feeRate)}
          </div>
        </div>
        <div className="surface-inset p-4">
          <div className="text-[11px] text-muted-foreground">状态</div>
          <div
            className={`mt-1 text-[22px] leading-snug ${
              data.confirmed ? 'text-green-600' : 'text-status-pending'
            }`}
          >
            {data.confirmed ? '已确认' : '待确认'}
          </div>
          <div className="mt-1 text-[11px] text-muted-foreground">
            {data.confirmed
              ? `链上已有 ${formatInt(data.confirmations)} 次确认`
              : '还在内存池，尚未进入区块'}
          </div>
        </div>
      </div>

      <ExplorerFieldGrid fields={fields} />

      <Accordion type="single" collapsible className="mt-6">
        <AccordionItem value="inputs">
          <AccordionTrigger>
            输入（钱从哪来）· {data.inputCount} 项
          </AccordionTrigger>
          <AccordionContent>
            <IoTable rows={data.inputs} showSource />
          </AccordionContent>
        </AccordionItem>
        <AccordionItem value="outputs">
          <AccordionTrigger>
            输出（钱到哪去）· {data.outputCount} 项
          </AccordionTrigger>
          <AccordionContent>
            <IoTable rows={data.outputs} showSource={false} />
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </ExplorerShell>
  );
};

export default ExplorerTxPage;
