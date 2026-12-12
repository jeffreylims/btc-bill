import assert from 'node:assert/strict';
import test from 'node:test';
import { ServiceUnavailableException } from '@nestjs/common';

import type { EthTxItem } from '@shared/api.interface';

import type { EvmChainProfile } from './evm.types';
import type { RoutescanTx } from '@server/modules/eth/routescan.types';
import { EvmBillService } from './evm-bill.service';

const ADDR = '0x' + 'a'.repeat(40);
const OTHER = '0x' + 'b'.repeat(40);

const profile = {
  chain: 'eth',
  displayName: '以太坊',
  sourceId: 'eth-routescan',
  config: {} as never,
  fixedParams: {},
} as unknown as EvmChainProfile;

type EvmAssembly = {
  parseWei: (profile: EvmChainProfile, value: string, field: string) => bigint;
  gasExhausted: (tx: EthTxItem) => boolean;
  normalizeTx: (
    profile: EvmChainProfile,
    tx: RoutescanTx,
    address: string,
    tipHeight: number,
  ) => EthTxItem | null;
  summarizeMonths: (txs: EthTxItem[]) => {
    month: string;
    txCount: number;
    failedCount: number;
    incomeWei: string;
    specialInflowWei: string;
    specialInflowCount: number;
    expenseWei: string;
    selfCount: number;
    selfWei: string;
    gasFeeWei: string;
    netWei: string;
  }[];
};

function makeService(): EvmAssembly {
  return new EvmBillService({} as never, {} as never, {} as never) as unknown as EvmAssembly;
}

function tx(over: Partial<RoutescanTx> = {}): RoutescanTx {
  return {
    blockNumber: '18000000',
    timeStamp: '1700000000',
    hash: '0x' + 'c'.repeat(64),
    nonce: '1',
    from: ADDR,
    to: OTHER,
    value: '1000000000000000000',
    gas: '21000',
    gasPrice: '20000000000',
    isError: '0',
    txreceipt_status: '1',
    gasUsed: '21000',
    methodId: '0x',
    functionName: '',
    contractAddress: '',
    ...over,
  };
}

test('parseWei：合法数量转 bigint，空值按 0，非法格式抛不可用', () => {
  const svc = makeService();
  assert.equal(svc.parseWei(profile, '1000', 'value'), 1000n);
  assert.equal(svc.parseWei(profile, '', 'value'), 0n);
  assert.throws(
    () => svc.parseWei(profile, 'abc', 'value'),
    ServiceUnavailableException,
  );
});

test('gasExhausted：用量达到上限判 out-of-gas；边界与非法值不误判', () => {
  const svc = makeService();
  const item = (gasUsed: string, gasLimit: string): EthTxItem =>
    ({ gasUsed, gasLimit }) as EthTxItem;

  assert.equal(svc.gasExhausted(item('21000', '21000')), true);
  assert.equal(svc.gasExhausted(item('20999', '21000')), false);
  assert.equal(svc.gasExhausted(item('21000', '0')), false);
  assert.equal(svc.gasExhausted(item('not-a-number', '21000')), false);
});

test('normalizeTx：转入判 in，价值计入流入，手续费由对手方承担', () => {
  const svc = makeService();
  const item = svc.normalizeTx(
    profile,
    tx({ from: OTHER, to: ADDR }),
    ADDR,
    18_000_010,
  );
  assert.ok(item);
  assert.equal(item.direction, 'in');
  assert.equal(item.inflowWei, '1000000000000000000');
  assert.equal(item.outflowWei, '0');
  assert.equal(item.feeBearer, 'counterparty');
  assert.equal(item.isSpecialInflow, false);
});

test('normalizeTx：转出判 out，价值与 gas 费都计入流出，手续费自己承担', () => {
  const svc = makeService();
  const item = svc.normalizeTx(
    profile,
    tx({ from: ADDR, to: OTHER }),
    ADDR,
    18_000_010,
  );
  assert.ok(item);
  assert.equal(item.direction, 'out');
  const gasFee = 21_000n * 20_000_000_000n;
  assert.equal(BigInt(item.outflowWei), 1_000_000_000_000_000_000n + gasFee);
  assert.equal(item.feeBearer, 'self');
});

test('normalizeTx：从自己转到自己判自转', () => {
  const svc = makeService();
  const item = svc.normalizeTx(
    profile,
    tx({ from: ADDR, to: ADDR }),
    ADDR,
    18_000_010,
  );
  assert.ok(item);
  assert.equal(item.direction, 'self');
});

test('normalizeTx：失败交易不计转账价值，gas 费仍计入自己的流出', () => {
  const svc = makeService();
  const item = svc.normalizeTx(
    profile,
    tx({ from: ADDR, to: OTHER, isError: '1', txreceipt_status: '0' }),
    ADDR,
    18_000_010,
  );
  assert.ok(item);
  assert.equal(item.isError, true);
  assert.equal(item.inflowWei, '0');
  const gasFee = 21_000n * 20_000_000_000n;
  assert.equal(BigInt(item.outflowWei), gasFee);
});

test('normalizeTx：与本地址无关的交易丢弃', () => {
  const svc = makeService();
  const item = svc.normalizeTx(
    profile,
    tx({ from: OTHER, to: '0x' + 'd'.repeat(40) }),
    ADDR,
    18_000_010,
  );
  assert.equal(item, null);
});

test('summarizeMonths：失败单独计数，普通转入/特殊转入/自转分开归集', () => {
  const svc = makeService();
  const base = {
    hash: '0x' + 'e'.repeat(64),
    netWei: '0',
    confirmations: 6,
    from: OTHER,
    to: ADDR,
    gasPriceWei: '20000000000',
    blockTime: 1_700_000_000,
    blockHeight: 18_000_000,
    nonce: '1',
    methodId: null,
    functionName: null,
    input: null,
  };
  const txs: EthTxItem[] = [
    {
      ...base,
      direction: 'in',
      valueWei: '500000000000000000',
      inflowWei: '500000000000000000',
      outflowWei: '0',
      gasFeeWei: '0',
      feeBearer: 'counterparty',
      isSpecialInflow: false,
      isError: false,
      gasLimit: '21000',
      gasUsed: '21000',
    },
    {
      ...base,
      hash: '0x' + 'f'.repeat(64),
      direction: 'self',
      valueWei: '300000000000000000',
      inflowWei: '300000000000000000',
      outflowWei: '300000000000000000',
      gasFeeWei: '420000000000000',
      feeBearer: 'self',
      isSpecialInflow: false,
      isError: false,
      gasLimit: '21000',
      gasUsed: '21000',
    },
    {
      ...base,
      hash: '0x' + '1'.repeat(64),
      direction: 'out',
      valueWei: '0',
      inflowWei: '0',
      outflowWei: '420000000000000',
      gasFeeWei: '420000000000000',
      feeBearer: 'self',
      isSpecialInflow: false,
      isError: true,
      gasLimit: '21000',
      gasUsed: '21000',
    },
  ];

  const months = svc.summarizeMonths(txs);
  assert.equal(months.length, 1);
  const [m] = months;
  assert.equal(m.txCount, 2);
  assert.equal(m.failedCount, 1);
  assert.equal(m.incomeWei, '500000000000000000');
  assert.equal(m.selfCount, 1);
  assert.equal(m.selfWei, '300000000000000000');
  assert.equal(m.expenseWei, '420000000000000');
});
