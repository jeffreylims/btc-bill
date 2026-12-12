import { Link, useParams } from 'react-router-dom';

import { Button } from '@client/src/components/ui/button';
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
  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useExplorerBlock(id);
  const page = data?.pages[0];
  const txs = data?.pages.flatMap((item) => item.txs) ?? [];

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

  if (isError || !page) {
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
      title={`区块 #${formatInt(page.height)}`}
      subtitle={page.hash}
      backTo="/explorer"
    >
      <ExplorerFieldGrid
        fields={[
          { label: '区块哈希', value: <span className="tnum break-all">{page.hash}</span>, wide: true },
          { label: '出块时间', value: formatDateTime(page.time) },
          { label: '交易数', value: formatInt(page.txCount) },
          { label: '区块大小', value: formatBytes(page.size) },
          { label: 'Weight', value: page.weight === null ? '—' : formatInt(page.weight) },
          { label: '版本', value: page.version === null ? '—' : String(page.version) },
          { label: 'Nonce', value: page.nonce === null ? '—' : String(page.nonce) },
          {
            label: '难度',
            value: page.difficulty === null ? '—' : formatInt(page.difficulty),
          },
          {
            label: 'Merkle Root',
            value: page.merkleRoot ? (
              <span className="tnum break-all">{page.merkleRoot}</span>
            ) : (
              '—'
            ),
            wide: true,
          },
          {
            label: '前一个区块',
            value: page.previousBlockHash ? (
              <Link
                to={`/explorer/block/${page.previousBlockHash}`}
                className="tnum text-primary hover:underline"
              >
                {shortHash(page.previousBlockHash, 16, 8)}
              </Link>
            ) : (
              '—'
            ),
          },
          {
            label: '后一个区块',
            value: page.nextBlockHash ? (
              <Link
                to={`/explorer/block/${page.nextBlockHash}`}
                className="tnum text-primary hover:underline"
              >
                {shortHash(page.nextBlockHash, 16, 8)}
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
            {page.txsTruncated
              ? `已加载 ${txs.length} 笔，共 ${formatInt(page.txCount)} 笔`
              : `共 ${txs.length} 笔`}
          </span>
        </div>
        <ExplorerTxTable
          txs={txs}
          emptyText="这个区块里暂时没有可展示的交易。"
        />
        {hasNextPage ? (
          <div className="flex justify-center pt-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => void fetchNextPage()}
              disabled={isFetchingNextPage}
            >
              {isFetchingNextPage ? '加载中…' : '加载更多交易'}
            </Button>
          </div>
        ) : null}
      </section>
    </ExplorerShell>
  );
};

export default ExplorerBlockPage;
