import assert from 'node:assert/strict';
import test from 'node:test';

import type {
  BtcAddressStats,
  BtcTxItem,
  BtcTxAddress,
} from '@shared/api.interface';

import type {
  EsploraAddressInfo,
  EsploraAddressStats,
  EsploraTx,
} from './esplora.types';
import { BtcService } from './btc.service';

/** 绕过 private 访问，只测纯组装逻辑，不接 HttpService / 上游 / 计数表 */
type BillAssembly = {
  toStats: (stats?: EsploraAddressStats) => BtcAddressStats;
  resolveTipHeight: (rawTip: unknown, txs: EsploraTx[]) => number;
  matchesAddress: (candidate: string | undefined, address: string) => boolean;
  normalizeTx: (
    tx: EsploraTx,
    address: string,
    tipHeight: number,
    mempoolSeenAt: number | null,
  ) => BtcTxItem | null;
  summarizeMonths: (txs: BtcTxItem[]) => {
    month: string;
    txCount: number;
    coinbaseCount: number;
    coinbaseSat: number;
    incomeSat: number;
    expenseSat: number;
    netSat: number;
  }[];
  buildBill: (
    address: string,
    addressType: 'segwit' | 'legacy' | 'taproot',
    snapshot: {
      source: string;
      address: EsploraAddressInfo;
      txs: EsploraTx[];
      tipHeight: number;
      mempoolTimes: Record<string, number>;
    },
    fiatQuote: null,
  ) => BtcAddressBill;
};

function makeService(): BillAssembly {
  return new BtcService(
    {} as never,
    {} as never,
    {} as never,
  ) as unknown as BillAssembly;
}

const SEGWIT = 'bc1qexampleaddress0000000000000000000000000';
const LEGACY = '1exampleaddress00000000000000000000000';

function tx(over: Partial<EsploraTx> = {}): EsploraTx {
  return {
    txid: 'a'.repeat(64),
    vin: [],
    vout: [],
    fee: 1_000,
    status: { confirmed: true, block_height: 800_000, block_time: 1_800_000_000 },
    ...over,
  };
}

test('toStats：汇总收付/笔数，UTXO 差额下限为 0', () => {
  const svc = makeService();
  const stats = svc.toStats({
    funded_txo_sum: 500_000,
    spent_txo_sum: 120_000,
    tx_count: 3,
    funded_txo_count: 5,
    spent_txo_count: 2,
  });
  assert.deepEqual(stats, {
    fundedSat: 500_000,
    spentSat: 120_000,
    txCount: 3,
    utxoCount: 3,
  });

  const empty = svc.toStats(undefined);
  assert.deepEqual(empty, {
    fundedSat: 0,
    spentSat: 0,
    txCount: 0,
    utxoCount: 0,
  });

  const negative = svc.toStats({
    funded_txo_sum: 0,
    spent_txo_sum: 0,
    tx_count: 0,
    funded_txo_count: 1,
    spent_txo_count: 4,
  });
  assert.equal(negative.utxoCount, 0);
});

test('resolveTipHeight：优先用链顶，缺失时从已确认交易最高块高兜底', () => {
  const svc = makeService();
  assert.equal(svc.resolveTipHeight(800_000, []), 800_000);
  assert.equal(svc.resolveTipHeight('800001', []), 800_001);

  const fromTxs = [
    tx({ status: { confirmed: true, block_height: 799_990, block_time: 1 } }),
    tx({ txid: 'b'.repeat(64), status: { confirmed: true, block_height: 799_999, block_time: 2 } }),
  ];
  assert.equal(svc.resolveTipHeight(null, fromTxs), 799_999);
  assert.equal(svc.resolveTipHeight(undefined, []), 0);
});

test('matchesAddress：segwit 地址大小写不敏感，legacy 地址严格相等', () => {
  const svc = makeService();
  assert.equal(svc.matchesAddress(SEGWIT, SEGWIT), true);
  assert.equal(svc.matchesAddress(SEGWIT.toUpperCase(), SEGWIT), true);
  assert.equal(svc.matchesAddress(undefined, SEGWIT), false);

  assert.equal(svc.matchesAddress(LEGACY, LEGACY), true);
  assert.equal(svc.matchesAddress(LEGACY.toUpperCase(), LEGACY), false);
});

test('normalizeTx：纯转入判 in，手续费由对手方承担', () => {
  const svc = makeService();
  const item = svc.normalizeTx(
    tx({ vout: [{ scriptpubkey_address: SEGWIT, value: 5_000 }] }),
    SEGWIT,
    800_000,
    null,
  );
  assert.ok(item);
  assert.equal(item.direction, 'in');
  assert.equal(item.inflowSat, 5_000);
  assert.equal(item.outflowSat, 0);
  assert.equal(item.feeBearer, 'counterparty');
  assert.equal(item.isCoinbase, false);
});

test('normalizeTx：纯转出判 out，手续费由自己承担', () => {
  const svc = makeService();
  const item = svc.normalizeTx(
    tx({
      vin: [{ prevout: { scriptpubkey_address: SEGWIT, value: 3_000 } }],
      vout: [{ scriptpubkey_address: 'bc1qother000000000000000000000000000000', value: 3_000 }],
    }),
    SEGWIT,
    800_000,
    null,
  );
  assert.ok(item);
  assert.equal(item.direction, 'out');
  assert.equal(item.outflowSat, 3_000);
  assert.equal(item.feeBearer, 'self');
});

test('normalizeTx：同时有进有出判自转，找零留在自己账户', () => {
  const svc = makeService();
  const item = svc.normalizeTx(
    tx({
      vin: [{ prevout: { scriptpubkey_address: SEGWIT, value: 2_000 } }],
      vout: [{ scriptpubkey_address: SEGWIT, value: 2_000 }],
    }),
    SEGWIT,
    800_000,
    null,
  );
  assert.ok(item);
  assert.equal(item.direction, 'self');
  assert.equal(item.inflowSat, 2_000);
  assert.equal(item.outflowSat, 2_000);
  assert.equal(item.changeSat, 2_000);
  assert.equal(item.netSat, 0);
});

test('normalizeTx：coinbase 奖励，手续费不由任何人承担', () => {
  const svc = makeService();
  const item = svc.normalizeTx(
    tx({
      vin: [{ is_coinbase: true }],
      vout: [{ scriptpubkey_address: SEGWIT, value: 6_250_000_00 }],
    }),
    SEGWIT,
    800_000,
    null,
  );
  assert.ok(item);
  assert.equal(item.isCoinbase, true);
  assert.equal(item.feeBearer, 'none');
  assert.equal(item.direction, 'in');
});

test('normalizeTx：未确认且 sequence 低于阈值才发 RBF 信号', () => {
  const svc = makeService();
  const rbf = svc.normalizeTx(
    tx({
      status: { confirmed: false },
      vin: [{ sequence: 0xfffffff0, prevout: { scriptpubkey_address: SEGWIT, value: 1 } }],
      vout: [{ scriptpubkey_address: SEGWIT, value: 1 }],
    }),
    SEGWIT,
    800_000,
    1_700_000_000,
  );
  assert.ok(rbf);
  assert.equal(rbf.rbfSignaled, true);
  assert.equal(rbf.confirmed, false);

  const noRbf = svc.normalizeTx(
    tx({
      status: { confirmed: false },
      vin: [{ sequence: 0xfffffffe, prevout: { scriptpubkey_address: SEGWIT, value: 1 } }],
      vout: [{ scriptpubkey_address: SEGWIT, value: 1 }],
    }),
    SEGWIT,
    800_000,
    1_700_000_000,
  );
  assert.ok(noRbf);
  assert.equal(noRbf.rbfSignaled, false);
});

test('normalizeTx：与本地址无任何进出的交易丢弃', () => {
  const svc = makeService();
  const item = svc.normalizeTx(
    tx({
      vin: [{ prevout: { scriptpubkey_address: '1other000000000000000000000000000', value: 1 } }],
      vout: [{ scriptpubkey_address: '1other000000000000000000000000000', value: 1 }],
    }),
    SEGWIT,
    800_000,
    null,
  );
  assert.equal(item, null);
});

test('summarizeMonths：coinbase 单列，普通收支分开，按月降序', () => {
  const svc = makeService();
  const txs: BtcTxItem[] = [
    {
      txid: 'c'.repeat(64),
      direction: 'in',
      inflowSat: 10_000,
      outflowSat: 0,
      changeSat: 0,
      netSat: 10_000,
      feeSat: 0,
      feeBearer: 'none',
      isCoinbase: true,
      rbfSignaled: false,
      confirmed: true,
      confirmations: 6,
      inputAddresses: [] as BtcTxAddress[],
      outputAddresses: [] as BtcTxAddress[],
      blockTime: 1_800_000_000,
      blockHeight: 800_000,
      mempoolSeenAt: null,
    },
    {
      txid: 'd'.repeat(64),
      direction: 'in',
      inflowSat: 5_000,
      outflowSat: 2_000,
      changeSat: 0,
      netSat: 3_000,
      feeSat: 1_000,
      feeBearer: 'self',
      isCoinbase: false,
      rbfSignaled: false,
      confirmed: true,
      confirmations: 6,
      inputAddresses: [] as BtcTxAddress[],
      outputAddresses: [] as BtcTxAddress[],
      blockTime: 1_800_000_000,
      blockHeight: 800_000,
      mempoolSeenAt: null,
    },
  ];

  const months = svc.summarizeMonths(txs);
  assert.equal(months.length, 1);
  const [m] = months;
  assert.equal(m.txCount, 2);
  assert.equal(m.coinbaseCount, 1);
  assert.equal(m.coinbaseSat, 10_000);
  assert.equal(m.incomeSat, 5_000);
  assert.equal(m.expenseSat, 2_000);
  assert.equal(m.netSat, 13_000);
});

test('buildBill：余额=累计收到-累计支出；上游笔数多于明细即标 truncated', () => {
  const svc = makeService();
  const bill = svc.buildBill(
    SEGWIT,
    'segwit',
    {
      source: 'mempool.space',
      address: {
        chain_stats: {
          funded_txo_sum: 500_000,
          spent_txo_sum: 120_000,
          tx_count: 5,
          funded_txo_count: 5,
          spent_txo_count: 2,
        },
        mempool_stats: { funded_txo_sum: 0, spent_txo_sum: 0, tx_count: 0 },
      },
      txs: [
        tx({ vout: [{ scriptpubkey_address: SEGWIT, value: 500_000 }] }),
        tx({
          txid: 'e'.repeat(64),
          vin: [{ prevout: { scriptpubkey_address: SEGWIT, value: 120_000 } }],
          vout: [{ scriptpubkey_address: 'bc1qother000000000000000000000000000000', value: 120_000 }],
        }),
      ],
      tipHeight: 800_000,
      mempoolTimes: {},
    },
    null,
  );

  assert.equal(bill.balanceSat, 380_000);
  assert.equal(bill.fiatValuation, null);
  assert.equal(bill.confirmedTxs.length, 2);
  assert.equal(bill.truncated, true);
});
