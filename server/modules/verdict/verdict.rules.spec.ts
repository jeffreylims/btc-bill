import assert from 'node:assert/strict';
import test from 'node:test';

import { VERDICT_RULES_CONFIG } from './verdict.config.ts';
import { evaluateVerdict } from './verdict.rules.ts';
import type {
  VerdictInput,
  VerdictTransactionInput,
} from './verdict.rules.ts';

const NOW_SECONDS = 1_800_000_000;
const SECONDS_PER_DAY = 24 * 60 * 60;
const BANNED_WORDS = ['风险', '可疑', '谨慎', '安全', '建议打钱'];

const daysAgo = (days: number): number =>
  NOW_SECONDS - days * SECONDS_PER_DAY;

const tx = (
  direction: VerdictTransactionInput['direction'],
  inflowAtomic: number,
  outflowAtomic: number,
  blockTime: number | null,
  isSpecial: boolean = false,
): VerdictTransactionInput => ({
  direction,
  inflowAtomic,
  outflowAtomic,
  blockTime,
  isSpecial,
});

const run = (input: VerdictInput) =>
  evaluateVerdict(input, VERDICT_RULES_CONFIG, NOW_SECONDS);

const withBalance = (
  transactions: VerdictTransactionInput[],
  pendingCount: number = 0,
): VerdictInput => ({
  transactions,
  pendingCount,
  pendingKnown: true,
  balanceAtomic: 120_000_000,
  symbol: 'BTC',
  decimals: 8,
});

const textOf = (result: ReturnType<typeof run>): string =>
  [result.headline, result.dataCompleteness, ...result.reasons].join(' ');

test('全新地址：0 笔交易 → fresh_address，完整度按字段实际填写', () => {
  const result = run({
    transactions: [],
    pendingCount: 0,
    pendingKnown: true,
    balanceAtomic: 12_345_678,
    symbol: 'BTC',
    decimals: 8,
  });

  assert.equal(result.verdict, 'fresh_address');
  assert.equal(result.headline, '可见交易 0 笔');
  assert.equal(result.dataCompleteness, '字段齐全');
  assert.equal(Object.prototype.hasOwnProperty.call(result, 'level'), false);
  assert.equal(
    Object.prototype.hasOwnProperty.call(result, 'confidence'),
    false,
  );
});

test('近期活跃：有收有支 → active_recent，只给笔数、时间和余额', () => {
  const result = run(
    withBalance([
      tx('in', 40_000_000, 0, daysAgo(8)),
      tx('in', 30_000_000, 0, daysAgo(6)),
      tx('out', 0, 20_000_000, daysAgo(4)),
      tx('out', 0, 10_000_000, daysAgo(2)),
    ]),
  );

  assert.equal(result.verdict, 'active_recent');
  assert.match(result.headline, /进账 2 笔/);
  assert.match(result.headline, /转出 2 笔/);
  assert.match(result.reasons.join(' '), /余额 1\.2 BTC/);
  assert.equal(result.dataCompleteness, '字段齐全');
});

test('只收不出：有进无出 → receiving_only，不写收款钱包等判断', () => {
  const result = run(
    withBalance([
      tx('in', 15_000_000, 0, daysAgo(12)),
      tx('in', 8_000_000, 0, daysAgo(5)),
    ]),
  );

  assert.equal(result.verdict, 'receiving_only');
  assert.match(result.headline, /进账 2 笔/);
  assert.match(result.reasons.join(' '), /最近一笔在 5 天前/);
  assert.doesNotMatch(textOf(result), /收款钱包|归集|核实/);
});

test('集中转入：最大单笔占总收入 95% → concentrated_inflow', () => {
  const result = run(
    withBalance(
      [
        tx('in', 95_000_000, 0, daysAgo(3)),
        tx('in', 5_000_000, 0, daysAgo(2)),
        tx('out', 0, 10_000_000, daysAgo(1)),
      ],
      1,
    ),
  );

  assert.equal(result.verdict, 'concentrated_inflow');
  assert.match(result.headline, /95%/);
  assert.match(result.reasons.join(' '), /未确认 1 笔/);
  assert.equal(result.dataCompleteness, '字段齐全');
});

test('长期沉默：末笔超过 180 天 → long_idle', () => {
  const result = run(
    withBalance([
      tx('in', 12_000_000, 0, daysAgo(420)),
      tx('out', 0, 6_000_000, daysAgo(260)),
    ]),
  );

  assert.equal(result.verdict, 'long_idle');
  assert.match(result.headline, /260 天前/);
  assert.match(result.reasons.join(' '), /进账 1 笔、转出 1 笔/);
});

test('只出不进：有出无进 → sending_only', () => {
  const result = run(
    withBalance([tx('out', 0, 8_000_000, daysAgo(4))]),
  );

  assert.equal(result.verdict, 'sending_only');
  assert.match(result.headline, /转出 1 笔/);
});

test('字段缺失：方向为空 → unknown，并给出缺失项数量', () => {
  const result = run({
    transactions: [tx(null, 5_000_000, 0, daysAgo(2))],
    pendingCount: 0,
    pendingKnown: true,
    balanceAtomic: 5_000_000,
    symbol: 'BTC',
    decimals: 8,
  });

  assert.equal(result.verdict, 'unknown');
  assert.match(result.dataCompleteness, /^缺 \d+ 项字段$/);
  assert.match(result.reasons.join(' '), /方向或金额字段/);
});

test('四类 fixture 的结论文案全部不含禁用词', () => {
  const results = [
    run(withBalance([])),
    run(
      withBalance([
        tx('in', 15_000_000, 0, daysAgo(12)),
        tx('in', 8_000_000, 0, daysAgo(5)),
      ]),
    ),
    run(
      withBalance([
        tx('in', 95_000_000, 0, daysAgo(3)),
        tx('in', 5_000_000, 0, daysAgo(2)),
        tx('out', 0, 10_000_000, daysAgo(1)),
      ]),
    ),
    run(
      withBalance([
        tx('in', 40_000_000, 0, daysAgo(8)),
        tx('out', 0, 20_000_000, daysAgo(4)),
      ]),
    ),
  ];

  for (const result of results) {
    const text = textOf(result);
    for (const word of BANNED_WORDS) {
      assert.equal(
        text.includes(word),
        false,
        `${result.verdict} 文案命中禁用词：${word}`,
      );
    }
    assert.ok(result.headline.length <= 40);
    assert.ok(result.reasons.length <= 3);
  }
});
