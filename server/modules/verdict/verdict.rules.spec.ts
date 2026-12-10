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

const daysAgo = (days: number): number =>
  NOW_SECONDS - days * SECONDS_PER_DAY;

const tx = (
  direction: VerdictTransactionInput['direction'],
  inflowAtomic: number,
  outflowAtomic: number,
  blockTime: number | null,
): VerdictTransactionInput => ({
  direction,
  inflowAtomic,
  outflowAtomic,
  blockTime,
});

const run = (input: VerdictInput) =>
  evaluateVerdict(input, VERDICT_RULES_CONFIG, NOW_SECONDS);

test('全新地址：0 笔交易 → fresh_address / unknown', () => {
  const result = run({ transactions: [], pendingCount: 0 });

  assert.equal(result.verdict, 'fresh_address');
  assert.equal(result.level, 'unknown');
  assert.ok(result.confidence >= 0.25 && result.confidence <= 0.35);
  assert.ok(result.reasons.length <= 3);
  assert.ok(Number.isFinite(result.confidence));
});

test('长期活跃：近期有收有支 → active_normal / safe', () => {
  const result = run({
    transactions: [
      tx('in', 40_000_000, 0, daysAgo(8)),
      tx('in', 30_000_000, 0, daysAgo(6)),
      tx('out', 0, 20_000_000, daysAgo(4)),
      tx('out', 0, 10_000_000, daysAgo(2)),
    ],
    pendingCount: 0,
  });

  assert.equal(result.verdict, 'active_normal');
  assert.equal(result.level, 'safe');
  assert.ok(result.confidence >= 0.85 && result.confidence <= 0.95);
  assert.ok(result.reasons.length <= 3);
});

test('只收不支：有进无出 → receiving_only / caution', () => {
  const result = run({
    transactions: [
      tx('in', 15_000_000, 0, daysAgo(12)),
      tx('in', 8_000_000, 0, daysAgo(5)),
    ],
    pendingCount: 0,
  });

  assert.equal(result.verdict, 'receiving_only');
  assert.equal(result.level, 'caution');
  assert.ok(result.confidence >= 0.65 && result.confidence <= 0.75);
  assert.ok(
    result.reasons.some((reason: string) => reason.includes('进账 2 笔')),
  );
});

test('长期沉默：末笔超过 180 天 → long_idle / caution', () => {
  const result = run({
    transactions: [
      tx('in', 12_000_000, 0, daysAgo(420)),
      tx('out', 0, 6_000_000, daysAgo(260)),
    ],
    pendingCount: 0,
  });

  assert.equal(result.verdict, 'long_idle');
  assert.equal(result.level, 'caution');
  assert.ok(result.confidence >= 0.65 && result.confidence <= 0.75);
  assert.ok(
    result.reasons.some((reason: string) => reason.includes('260 天前')),
  );
});

test('字段缺失：方向解析不出来 → unknown / unknown', () => {
  const result = run({
    transactions: [tx(null, 5_000_000, 0, daysAgo(2))],
    pendingCount: 0,
  });

  assert.equal(result.verdict, 'unknown');
  assert.equal(result.level, 'unknown');
  assert.equal(result.confidence, 0);
  assert.ok(result.reasons.length <= 3);
});

test('可疑特征：单笔进账集中 → suspicious_pattern / danger', () => {
  const result = run({
    transactions: [
      tx('in', 95_000_000, 0, daysAgo(3)),
      tx('in', 5_000_000, 0, daysAgo(2)),
      tx('out', 0, 10_000_000, daysAgo(1)),
    ],
    pendingCount: 1,
  });

  assert.equal(result.verdict, 'suspicious_pattern');
  assert.equal(result.level, 'danger');
  assert.ok(result.confidence >= 0.6 && result.confidence <= 0.7);
  assert.ok(result.reasons.length <= 3);
});
