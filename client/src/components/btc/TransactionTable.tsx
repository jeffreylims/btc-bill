import type { BtcTxItem } from '@shared/api.interface';
import {
  Table,
  type TableColumnsType,
} from '@lark-apaas/client-toolkit/antd-table';
import { UniversalLink } from '@lark-apaas/client-toolkit/components/UniversalLink';
import { ExternalLink } from 'lucide-react';

import {
  formatBlockTime,
  formatBtc,
  shortenMiddle,
} from '@client/src/utils/btc';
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
import TxInputTypes from './TxInputTypes';

interface TransactionTableProps {
  txs: BtcTxItem[];
}

const columns: TableColumnsType<BtcTxItem> = [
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
            className="mt-0.5 shrink-0"
          />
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
];

const TransactionTable = ({ txs }: TransactionTableProps) => (
  <Table<BtcTxItem>
    columns={columns}
    dataSource={txs}
    rowKey="txid"
    pagination={false}
    size="middle"
    scroll={{ x: 960, y: 520 }}
  />
);

export default TransactionTable;
