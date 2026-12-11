import assert from 'node:assert/strict';
import test from 'node:test';

import {
  APPROVED_DISCLAIMER,
  scanFactualContent,
} from './bill-pdf.content-guard.ts';

test('多位数与小数百分比命中定性正则', () => {
  const samples = [
    '置信度 95%',
    '可信度：100',
    '风险等级 87.5',
    '风险评分: 12',
    '风险评级：1000',
    '评级 66.6',
  ];
  for (const text of samples) {
    const result = scanFactualContent([text]);
    assert.equal(result.ok, false, `应命中：${text}`);
    assert.ok(result.hits.length > 0);
  }
});

test('个位数仍命中，未因放宽正则漏判', () => {
  const result = scanFactualContent(['置信度 8']);
  assert.equal(result.ok, false);
});

test('免责句白名单豁免，单独出现不算命中', () => {
  const result = scanFactualContent([APPROVED_DISCLAIMER]);
  assert.equal(result.ok, true);
});

test('免责句豁免后其余违规内容仍被检出', () => {
  const result = scanFactualContent([
    `${APPROVED_DISCLAIMER} 置信度 95%`,
  ]);
  assert.equal(result.ok, false);
});

test('纯事实文案不命中', () => {
  const result = scanFactualContent([
    '本批到账 0.52 BTC，共 3 笔；最近一笔在 2026-01-02。',
  ]);
  assert.equal(result.ok, true);
});
