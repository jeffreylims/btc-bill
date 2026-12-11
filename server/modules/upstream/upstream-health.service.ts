import { Injectable, Logger } from '@nestjs/common';

import type {
  UpstreamCircuitState,
  UpstreamHealthItem,
  UpstreamHealthSnapshot,
  UpstreamSourceId,
} from '@shared/api.interface';

import { env } from '@server/common/config/env';

import { UPSTREAM_SOURCE_LIST, UPSTREAM_SOURCES } from './upstream.sources';

/** 连续失败达到该次数即熔断 */
export const CIRCUIT_FAILURE_THRESHOLD = 5;
/** 熔断保持时长，到期后允许一次半开探测 */
export const CIRCUIT_OPEN_MS = 60_000;
/** 健康统计窗口 */
export const HEALTH_WINDOW_MS = 60 * 60 * 1000;
/** 单源样本上限，防止内存无界增长 */
const MAX_SAMPLES = 2_000;
/** 429 事件保留上限 */
const MAX_STATUS_EVENTS = 1_000;

interface HealthSample {
  at: number;
  ok: boolean;
  durationMs: number;
}

interface SourceState {
  consecutiveFailures: number;
  openedAt: number | null;
  probeInFlight: boolean;
  samples: HealthSample[];
  /** 上游返回 429 的时间戳，按窗口取数 */
  upstream429: number[];
  /** 熔断累计打开次数（含半开探测失败重开） */
  circuitOpenCount: number;
  lastErrorText: string | null;
  lastSuccessAt: number | null;
  lastFailureAt: number | null;
}

/** 监控告警用的窗口指标 */
export interface SourceWindowMetrics {
  sourceId: UpstreamSourceId;
  sampleCount: number;
  successCount: number;
  successRate: number | null;
  p95LatencyMs: number | null;
  upstream429Count: number;
  circuitState: UpstreamCircuitState;
  circuitOpenCount: number;
  consecutiveFailures: number;
  lastErrorText: string | null;
}

export interface CircuitGate {
  allowed: boolean;
  state: UpstreamCircuitState;
}

@Injectable()
export class UpstreamHealthService {
  private readonly logger = new Logger('UpstreamHealth');
  private readonly states = new Map<UpstreamSourceId, SourceState>();
  private readonly faulted = new Set<UpstreamSourceId>();
  // production 恒为 false；dev 由 DEBUG_ENDPOINTS_ENABLED 控制
  readonly faultInjectEnabled = env.debugEndpointsEnabled;

  /** 请求发出去之前调用，负责熔断判定与半开探测占位 */
  beginRequest(sourceId: UpstreamSourceId): CircuitGate {
    const state = this.state(sourceId);
    const now = Date.now();
    if (state.openedAt === null) {
      return { allowed: true, state: 'closed' };
    }
    if (now - state.openedAt >= CIRCUIT_OPEN_MS) {
      if (state.probeInFlight) {
        return { allowed: false, state: 'half-open' };
      }
      state.probeInFlight = true;
      return { allowed: true, state: 'half-open' };
    }
    return { allowed: false, state: 'open' };
  }

  recordSuccess(sourceId: UpstreamSourceId, durationMs: number): void {
    const state = this.state(sourceId);
    const now = Date.now();
    this.pushSample(state, { at: now, ok: true, durationMs });
    const wasOpen = state.openedAt !== null;
    state.consecutiveFailures = 0;
    state.openedAt = null;
    state.probeInFlight = false;
    state.lastSuccessAt = now;
    if (wasOpen) {
      this.logger.log(
        JSON.stringify({
          event: 'upstream.circuit_recover',
          sourceId,
          sourceName: UPSTREAM_SOURCES[sourceId].name,
          probeDurationMs: durationMs,
        }),
      );
    }
  }

  /** 上游返回 429 时记一笔（重试中的每次尝试各记一次），供告警按窗口统计 */
  recordUpstreamStatus(sourceId: UpstreamSourceId, status: number): void {
    if (status !== 429) {
      return;
    }
    const state = this.state(sourceId);
    state.upstream429.push(Date.now());
    if (state.upstream429.length > MAX_STATUS_EVENTS) {
      state.upstream429.splice(
        0,
        state.upstream429.length - MAX_STATUS_EVENTS,
      );
    }
  }

  recordFailure(
    sourceId: UpstreamSourceId,
    durationMs: number,
    errorText: string,
  ): void {
    const state = this.state(sourceId);
    const now = Date.now();
    this.pushSample(state, { at: now, ok: false, durationMs });
    const wasProbing = state.probeInFlight;
    state.consecutiveFailures += 1;
    state.lastErrorText = errorText.slice(0, 200);
    state.lastFailureAt = now;
    state.probeInFlight = false;

    if (state.openedAt !== null) {
      if (wasProbing) {
        state.openedAt = now;
        state.circuitOpenCount += 1;
        this.logger.warn(
          JSON.stringify({
            event: 'upstream.circuit_probe_failed',
            sourceId,
            sourceName: UPSTREAM_SOURCES[sourceId].name,
            reopenSeconds: CIRCUIT_OPEN_MS / 1_000,
            errorText: state.lastErrorText,
          }),
        );
      }
      return;
    }

    if (state.consecutiveFailures >= CIRCUIT_FAILURE_THRESHOLD) {
      state.openedAt = now;
      state.circuitOpenCount += 1;
      this.logger.warn(
        JSON.stringify({
          event: 'upstream.circuit_open',
          sourceId,
          sourceName: UPSTREAM_SOURCES[sourceId].name,
          consecutiveFailures: state.consecutiveFailures,
          openSeconds: CIRCUIT_OPEN_MS / 1_000,
          errorText: state.lastErrorText,
        }),
      );
    }
  }

  isFaulted(sourceId: UpstreamSourceId): boolean {
    return this.faulted.has(sourceId);
  }

  setFault(sourceId: UpstreamSourceId, down: boolean): void {
    if (down) {
      this.faulted.add(sourceId);
    } else {
      this.faulted.delete(sourceId);
      const state = this.state(sourceId);
      state.consecutiveFailures = 0;
      state.openedAt = null;
      state.probeInFlight = false;
    }
    this.logger.warn(
      JSON.stringify({
        event: down ? 'upstream.fault_inject_on' : 'upstream.fault_inject_off',
        sourceId,
        sourceName: UPSTREAM_SOURCES[sourceId].name,
      }),
    );
  }

  /** 按任意窗口汇总单源指标：成功率、P95 耗时、429 次数、熔断态 */
  windowMetrics(windowMs: number, now: number = Date.now()): SourceWindowMetrics[] {
    return UPSTREAM_SOURCE_LIST.map((source) => {
      const state = this.state(source.id);
      const recent = state.samples.filter(
        (sample) => now - sample.at <= windowMs,
      );
      state.upstream429 = state.upstream429.filter(
        (at) => now - at <= windowMs,
      );
      const durations = recent
        .map((sample) => sample.durationMs)
        .sort((a: number, b: number) => a - b);
      const successCount = recent.filter((sample) => sample.ok).length;
      const circuitState: UpstreamCircuitState =
        state.openedAt === null
          ? 'closed'
          : now - state.openedAt >= CIRCUIT_OPEN_MS
            ? 'half-open'
            : 'open';
      return {
        sourceId: source.id,
        sampleCount: recent.length,
        successCount,
        successRate:
          recent.length === 0 ? null : successCount / recent.length,
        p95LatencyMs:
          durations.length === 0
            ? null
            : durations[Math.max(Math.ceil(durations.length * 0.95) - 1, 0)] ??
              null,
        upstream429Count: state.upstream429.length,
        circuitState,
        circuitOpenCount: state.circuitOpenCount,
        consecutiveFailures: state.consecutiveFailures,
        lastErrorText: state.lastErrorText,
      };
    });
  }

  snapshot(): UpstreamHealthSnapshot {
    const now = Date.now();
    const items = UPSTREAM_SOURCE_LIST.map((source) => {
      const state = this.state(source.id);
      const recent = state.samples.filter(
        (sample) => now - sample.at <= HEALTH_WINDOW_MS,
      );
      state.samples = recent;
      const successCount = recent.filter((sample) => sample.ok).length;
      const totalDuration = recent.reduce(
        (sum, sample) => sum + sample.durationMs,
        0,
      );
      const circuitState: UpstreamCircuitState =
        state.openedAt === null
          ? 'closed'
          : now - state.openedAt >= CIRCUIT_OPEN_MS
            ? 'half-open'
            : 'open';
      const openRemainingSeconds =
        state.openedAt === null
          ? 0
          : Math.max(
              0,
              Math.ceil(
                (state.openedAt + CIRCUIT_OPEN_MS - now) / 1_000,
              ),
            );
      return {
        sourceId: source.id,
        sourceName: source.name,
        chainName: source.chainName,
        baseUrl: source.baseUrl,
        sampleCount: recent.length,
        successCount,
        successRate: recent.length === 0 ? null : successCount / recent.length,
        avgLatencyMs:
          recent.length === 0 ? null : Math.round(totalDuration / recent.length),
        circuitState,
        openRemainingSeconds,
        consecutiveFailures: state.consecutiveFailures,
        lastErrorText: state.lastErrorText,
        lastSuccessAt:
          state.lastSuccessAt === null
            ? null
            : new Date(state.lastSuccessAt).toISOString(),
        lastFailureAt:
          state.lastFailureAt === null
            ? null
            : new Date(state.lastFailureAt).toISOString(),
        faultInjected: this.faulted.has(source.id),
      } satisfies UpstreamHealthItem;
    });

    return {
      windowMinutes: HEALTH_WINDOW_MS / 60_000,
      generatedAt: new Date().toISOString(),
      items,
      faultInjectEnabled: this.faultInjectEnabled,
    };
  }

  private state(sourceId: UpstreamSourceId): SourceState {
    let state = this.states.get(sourceId);
    if (!state) {
      state = {
        consecutiveFailures: 0,
        openedAt: null,
        probeInFlight: false,
        samples: [],
        upstream429: [],
        circuitOpenCount: 0,
        lastErrorText: null,
        lastSuccessAt: null,
        lastFailureAt: null,
      };
      this.states.set(sourceId, state);
    }
    return state;
  }

  private pushSample(state: SourceState, sample: HealthSample): void {
    state.samples.push(sample);
    if (state.samples.length > MAX_SAMPLES) {
      state.samples.splice(0, state.samples.length - MAX_SAMPLES);
    }
  }
}
