import { useMemo, useState } from 'react';
import type { EthTxItem } from '@shared/api.interface';
import {
  Table,
  type TableColumnsType,
} from '@lark-apaas/client-toolkit/antd-table';
import { UniversalLink } from '@lark-apaas/client-toolkit/components/UniversalLink';
import { ChevronDown, ExternalLink } from 'lucide-react';

import { Button } from '@client/src/components/ui/button';
import { formatBlockTime, shortenMiddle } from '@client/src/utils/btc';
import { formatEth } from '@client/src/utils/eth';
import {
  describeEthTx,
  ethConfirmationText,
  ethFeeOwnerText,
  ethTxAmountClass,
  ethTxAmountLabel,
  ethTxAmountText,
} from '@client/src/utils/eth-summary';
import { cn } from '@/lib/utils';

import DirectionBadge from '@client/src/components/btc/DirectionBadge';
import GlossaryTerm from '@client/src/components/btc/GlossaryTerm';

import EthStatusBadge from './EthStatusBadge';
import EthTransactionDetail from './EthTransactionDetail';

interface EthTransactionTableProps {
  txs: EthTxItem[];
}

const EthTransactionTable = ({ txs }: EthTransactionTableProps) => {
  const [expandedKeys, setExpandedKeys] = useState<string[]>([]);

  const columns = useMemo<TableColumnsType<EthTxItem>>(
    () => [
      {
        title: '日期（北京时间）',
        dataIndex: 'blockTime',
        width: 124,
        render: (value: number) => (
          <span className="tnum text-[12px]">{formatBlockTime(value)}</span>
        ),
      },
      {
        title: '这笔交易',
        key: 'summary',
        width: 360,
        render: (_value: unknown, record: EthTxItem) => (
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-start gap-1.5">
              <DirectionBadge
                direction={record.direction}
                isCoinbase={false}
                isSpecialInflow={record.isSpecialInflow}
                className="mt-0.5 shrink-0"
              />
              <EthStatusBadge isError={record.isError} className="mt-0.5" />
            </div>
            <p className="text-[11px] leading-5 text-foreground">
              {describeEthTx(record)}
            </p>
          </div>
        ),
      },
      {
        title: (
          <span>
            实际到账 / 扣款 (<GlossaryTerm term="eth">ETH</GlossaryTerm>)
          </span>
        ),
        dataIndex: 'netWei',
        width: 150,
        align: 'right',
        render: (_value: string, record: EthTxItem) => (
          <div className="text-right">
            <span
              className={cn(
                'tnum block text-[12px] font-medium',
                ethTxAmountClass(record),
              )}
            >
              {ethTxAmountText(record)}
            </span>
            <span className="mt-0.5 block text-[10px] text-muted-foreground">
              {ethTxAmountLabel(record)}
            </span>
          </div>
        ),
      },
      {
        title: <GlossaryTerm term="gas">gas 费</GlossaryTerm>,
        dataIndex: 'gasFeeWei',
        width: 132,
        align: 'right',
        render: (_value: string, record: EthTxItem) => (
          <div className="text-right">
            <span className="tnum block text-[12px]">
              {formatEth(record.gasFeeWei)}
            </span>
            <span className="mt-0.5 block text-[10px] leading-4 text-muted-foreground">
              {ethFeeOwnerText(record)}
            </span>
          </div>
        ),
      },
      {
        title: <GlossaryTerm term="confirmations">确认</GlossaryTerm>,
        dataIndex: 'confirmations',
        width: 112,
        align: 'center',
        render: (value: number) => (
          <span className="tnum text-[11px] text-foreground">
            {ethConfirmationText(value)}
          </span>
        ),
      },
      {
        title: '交易哈希',
        dataIndex: 'hash',
        width: 146,
        render: (value: string) => (
          <UniversalLink
            to={`https://etherscan.io/tx/${value}`}
            className="tnum inline-flex items-center gap-1 text-[11px] text-primary underline-offset-4 hover:underline"
          >
            {shortenMiddle(value, 8, 6)}
            <ExternalLink className="size-3 shrink-0" />
          </UniversalLink>
        ),
      },
      {
        title: '详情',
        key: 'detail',
        width: 76,
        fixed: 'right',
        render: (_value: unknown, record: EthTxItem) => {
          const isExpanded = expandedKeys.includes(record.hash);
          return (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-expanded={isExpanded}
              aria-label={`${isExpanded ? '收起' : '查看'}交易 ${shortenMiddle(record.hash, 6, 4)} 详情`}
              className="h-7 gap-1 rounded-full px-2.5 text-[11px] text-primary"
              onClick={() => {
                setExpandedKeys((previous: string[]) =>
                  isExpanded
                    ? previous.filter((key: string) => key !== record.hash)
                    : [...previous, record.hash],
                );
              }}
            >
              {isExpanded ? '收起' : '详情'}
              <ChevronDown
                className={cn(
                  'size-3 transition-transform',
                  isExpanded && 'rotate-180',
                )}
              />
            </Button>
          );
        },
      },
    ],
    [expandedKeys],
  );

  return (
    <Table<EthTxItem>
      columns={columns}
      dataSource={txs}
      rowKey="hash"
      pagination={false}
      size="middle"
      rowClassName={(record: EthTxItem) =>
        expandedKeys.includes(record.hash) ? 'bg-secondary/45' : ''
      }
      expandable={{
        expandedRowKeys: expandedKeys,
        expandedRowRender: (record: EthTxItem) => (
          <EthTransactionDetail tx={record} />
        ),
        showExpandColumn: false,
      }}
      scroll={{ x: 1120, y: 520 }}
    />
  );
};

export default EthTransactionTable;
