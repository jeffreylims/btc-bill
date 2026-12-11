import assert from 'node:assert/strict';
import test from 'node:test';

import {
  CIRCUIT_FAILURE_THRESHOLD,
  CIRCUIT_OPEN_MS,
  UpstreamHealthService,
} from './upstream-health.service.ts';
import type { CounterService } from '@server/common/counter/counter.service.ts';

const SOURCE = 'btc-primary' as const;

/** 空桩：熔断状态机本身不依赖计数表持久化，计数写读全置空 */
const noopCounters = {
  async record() {},
  async count() {
    return 0;
  },
  async oldestEventAt() {
    return null;
  },
  async countGrouped() {
    return {};
  },
  async samples() {
    return [];
  },
  async purge() {
    return 0;
  },
} as unknown as CounterService;

interface HealthState {
  consecutiveFailures: number;
  openedAt: number | null;
  probeInFlight: boolean;
  circuitOpenCount: number;
}

function makeHealth(): UpstreamHealthService {
  return new UpstreamHealthService(noopCounters);
}

function stateOf(health: UpstreamHealthService): HealthState {
  const states = (health as unknown as { states: Map<string, HealthState> }).states;
  const state = states.get(SOURCE);
  assert.ok(state, '熔断状态应已初始化');
  return state;
}

test('初始为 closed，请求放行', () => {
  const health = makeHealth();
  const gate = health.beginRequest(SOURCE);
  assert.equal(gate.allowed, true);
  assert.equal(gate.state, 'closed');
});

test('连续失败达到阈值后熔断，open 期拒绝请求', async () => {
  const health = makeHealth();
  for (let i = 0; i < CIRCUIT_FAILURE_THRESHOLD; i += 1) {
    await health.recordFailure(SOURCE, 100, 'network');
  }
  const state = stateOf(health);
  assert.equal(state.consecutiveFailures, CIRCUIT_FAILURE_THRESHOLD);
  assert.notEqual(state.openedAt, null);
  assert.equal(state.circuitOpenCount, 1);

  const gate = health.beginRequest(SOURCE);
  assert.equal(gate.allowed, false);
  assert.equal(gate.state, 'open');
});

test('熔断到期进入半开：首个探测放行并占位，占位期间不再重复放行', async () => {
  const health = makeHealth();
  await health.recordFailure(SOURCE, 100, 'init'); // 先落地熔断状态
  const state = stateOf(health);
  state.openedAt = Date.now() - CIRCUIT_OPEN_MS - 1_000;

  const first = health.beginRequest(SOURCE);
  assert.equal(first.allowed, true);
  assert.equal(first.state, 'half-open');
  assert.equal(state.probeInFlight, true);

  const second = health.beginRequest(SOURCE);
  assert.equal(second.allowed, false);
  assert.equal(second.state, 'half-open');
});

test('半开探测失败：熔断重新打开并累计打开次数', async () => {
  const health = makeHealth();
  await health.recordFailure(SOURCE, 100, 'init');
  const state = stateOf(health);
  state.openedAt = Date.now() - CIRCUIT_OPEN_MS - 1_000;

  const probe = health.beginRequest(SOURCE);
  assert.equal(probe.state, 'half-open');
  const openCountBefore = state.circuitOpenCount;

  await health.recordFailure(SOURCE, 100, 'network');

  assert.equal(state.probeInFlight, false);
  assert.notEqual(state.openedAt, null);
  assert.equal(state.circuitOpenCount, openCountBefore + 1);
  assert.equal(health.beginRequest(SOURCE).state, 'open');
});

test('半开探测成功：熔断恢复 closed，连续失败计数清零', async () => {
  const health = makeHealth();
  await health.recordFailure(SOURCE, 100, 'init');
  const state = stateOf(health);
  state.openedAt = Date.now() - CIRCUIT_OPEN_MS - 1_000;

  const probe = health.beginRequest(SOURCE);
  assert.equal(probe.state, 'half-open');

  await health.recordSuccess(SOURCE, 120);

  assert.equal(state.openedAt, null);
  assert.equal(state.probeInFlight, false);
  assert.equal(state.consecutiveFailures, 0);
  assert.equal(health.beginRequest(SOURCE).state, 'closed');
});
