import { useMemo, useState } from 'react';
import type { BtcTxItem } from '@shared/api.interface';
import {
  Table,
  type TableColumnsType,
} from '@lark-apaas/client-toolkit/antd-table';
import { UniversalLink } from '@lark-apaas/client-toolkit/components/UniversalLink';
import { ChevronDown, ExternalLink } from 'lucide-react';

import { Button } from '@client/src/components/ui/button';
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

import DirectionBadge from './DirectionBadge';
import GlossaryTerm from './GlossaryTerm';
import RbfBadge from './RbfBadge';
import TransactionDetail from './TransactionDetail';
import TxInputTypes from './TxInputTypes';

interface TransactionTableProps {
  txs: BtcTxItem[];
}

const TransactionTable = ({ txs }: TransactionTableProps) => {
  const [expandedKeys, setExpandedKeys] = useState<string[]>([]);

  const columns = useMemo<TableColumnsType<BtcTxItem>>(
    () => [
      {
        title: '日期（北京时间）',
        dataIndex: 'blockTime',
        width: 124,
        render: (value: number | null) => (
          <span className="tnum text-[12px]">{formatBlockTime(value)}</span>
        ),
      },
      {
        title: '这笔交易',
        key: 'summary',
        width: 350,
        render: (_value: unknown, record: BtcTxItem) => (
          <div className="space-y-1.5">
            <div className="flex items-start gap-1.5">
              <DirectionBadge
                direction={record.direction}
                isCoinbase={record.isCoinbase}
                className="mt-0.5 shrink-0"
              />
              <RbfBadge rbfSignaled={record.rbfSignaled} className="mt-0.5" />
              <p className="text-[11px] leading-5 text-foreground">
                {describeTx(record, false)}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] text-muted-foreground">
              <GlossaryTerm term="inputs">资金来源</GlossaryTerm>
              <TxInputTypes inputs={record.inputAddresses} />
            </div>
          </div>
        ),
      },
      {
        title: (
          <span>
            实际到账 / 扣款 (<GlossaryTerm term="btc">BTC</GlossaryTerm>)
          </span>
        ),
        dataIndex: 'netSat',
        width: 142,
        align: 'right',
        render: (_value: number, record: BtcTxItem) => (
          <div className="text-right">
            <span
              className={cn(
                'tnum block text-[12px] font-medium',
                txAmountClass(record.direction),
              )}
            >
              {formatTxAmount(record)}
            </span>
            <span className="mt-0.5 block text-[10px] text-muted-foreground">
              {txAmountLabel(record)}
            </span>
          </div>
        ),
      },
      {
        title: <GlossaryTerm term="fee">手续费</GlossaryTerm>,
        dataIndex: 'feeSat',
        width: 132,
        align: 'right',
        render: (_value: number, record: BtcTxItem) => (
          <div className="text-right">
            <span className="tnum block text-[12px]">
              {formatBtc(record.feeSat)}
            </span>
            <span className="mt-0.5 block text-[10px] leading-4 text-muted-foreground">
              {feeOwnerText(record)}
            </span>
          </div>
        ),
      },
      {
        title: <GlossaryTerm term="confirmations">确认</GlossaryTerm>,
        dataIndex: 'confirmations',
        width: 104,
        align: 'center',
        render: (value: number) => (
          <span className="tnum text-[11px] text-foreground">
            {value > 0 ? confirmationText(value) : '待打包'}
          </span>
        ),
      },
      {
        title: '交易哈希',
        dataIndex: 'txid',
        width: 146,
        render: (value: string) => (
          <UniversalLink
            to={`https://mempool.space/tx/${value}`}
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
        render: (_value: unknown, record: BtcTxItem) => {
          const isExpanded = expandedKeys.includes(record.txid);
          return (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              aria-expanded={isExpanded}
              aria-label={`${isExpanded ? '收起' : '查看'}交易 ${shortenMiddle(record.txid, 6, 4)} 详情`}
              className="h-7 gap-1 rounded-full px-2.5 text-[11px] text-primary"
              onClick={() => {
                setExpandedKeys((previous: string[]) =>
                  isExpanded
                    ? previous.filter((key: string) => key !== record.txid)
                    : [...previous, record.txid],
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
    <div className="[&_.ant-table-thead_th]:bg-secondary/55! [&_.ant-table-thead_th]:text-[11px]! [&_.ant-table-thead_th]:text-muted-foreground! [&_.ant-table-tbody_td]:border-border/60!">
      <Table<BtcTxItem>
        columns={columns}
        dataSource={txs}
        rowKey="txid"
        pagination={false}
        size="middle"
        expandable={{
          expandedRowKeys: expandedKeys,
          expandedRowClassName: () => 'bg-secondary/45',
          expandedRowRender: (record: BtcTxItem) => (
            <TransactionDetail tx={record} />
          ),
          showExpandColumn: false,
        }}
        scroll={{ x: 1080, y: 520 }}
      />
    </div>
  );
};

export default TransactionTable;
