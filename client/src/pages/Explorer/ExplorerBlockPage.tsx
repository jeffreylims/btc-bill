import { Link, useParams } from 'react-router-dom';

import {
  ExplorerErrorState,
  ExplorerQuerySkeleton,
  ExplorerShell,
} from '@client/src/components/explorer/ExplorerShell';
import { ExplorerFieldGrid } from '@client/src/components/explorer/ExplorerFieldGrid';
import { ExplorerTxTable } from '@client/src/components/explorer/ExplorerTxTable';
import {
  formatBytes,
  formatDateTime,
  formatInt,
  shortHash,
} from '@client/src/components/explorer/explorer-format';
import { getExplorerErrorMessage } from '@client/src/api/explorer';
import { useExplorerBlock } from '@client/src/hooks/useExplorer';

const BlockPageSkeleton = () => (
  <div className="space-y-5">
    <ExplorerQuerySkeleton rows={3} />
    <ExplorerQuerySkeleton rows={6} />
  </div>
);

const ExplorerBlockPage = () => {
  const { id = '' } = useParams<{ id: string }>();
  const { data, isLoading, isError, error, refetch } = useExplorerBlock(id);

  if (isLoading) {
    return (
      <ExplorerShell
        title="区块详情"
        subtitle="正在从公开节点读取区块。"
        backTo="/explorer"
      >
        <BlockPageSkeleton />
      </ExplorerShell>
    );
  }

  if (isError || !data) {
    return (
      <ExplorerShell
        title="区块详情"
        backTo="/explorer"
      >
        <ExplorerErrorState
          message={getExplorerErrorMessage(
            error,
            '这个区块没有加载下来，可能哈希填错了，或公开节点暂时不可用。',
          )}
          onRetry={() => void refetch()}
        />
      </ExplorerShell>
    );
  }

  return (
    <ExplorerShell
      title={`区块 #${formatInt(data.height)}`}
      subtitle={data.hash}
      backTo="/explorer"
    >
      <ExplorerFieldGrid
        fields={[
          { label: '区块哈希', value: <span className="tnum break-all">{data.hash}</span>, wide: true },
          { label: '出块时间', value: formatDateTime(data.time) },
          { label: '交易数', value: formatInt(data.txCount) },
          { label: '区块大小', value: formatBytes(data.size) },
          { label: 'Weight', value: data.weight === null ? '—' : formatInt(data.weight) },
          { label: '版本', value: data.version === null ? '—' : String(data.version) },
          { label: 'Nonce', value: data.nonce === null ? '—' : String(data.nonce) },
          {
            label: '难度',
            value: data.difficulty === null ? '—' : formatInt(data.difficulty),
          },
          {
            label: 'Merkle Root',
            value: data.merkleRoot ? (
              <span className="tnum break-all">{data.merkleRoot}</span>
            ) : (
              '—'
            ),
            wide: true,
          },
          {
            label: '前一个区块',
            value: data.previousBlockHash ? (
              <Link
                to={`/explorer/block/${data.previousBlockHash}`}
                className="tnum text-primary hover:underline"
              >
                {shortHash(data.previousBlockHash, 16, 8)}
              </Link>
            ) : (
              '—'
            ),
          },
          {
            label: '后一个区块',
            value: data.nextBlockHash ? (
              <Link
                to={`/explorer/block/${data.nextBlockHash}`}
                className="tnum text-primary hover:underline"
              >
                {shortHash(data.nextBlockHash, 16, 8)}
              </Link>
            ) : (
              '这是当前最新区块，还没有后一个区块'
            ),
          },
        ]}
      />

      <section className="mt-6">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-[15px] font-medium text-foreground">区块内交易</h2>
          <span className="text-[11px] text-muted-foreground">
            {data.txsTruncated
              ? `只展示前 ${data.txs.length} 笔，共 ${formatInt(data.txCount)} 笔`
              : `共 ${data.txs.length} 笔`}
          </span>
        </div>
        <ExplorerTxTable
          txs={data.txs}
          emptyText="这个区块里暂时没有可展示的交易。"
        />
      </section>
    </ExplorerShell>
  );
};

export default ExplorerBlockPage;
