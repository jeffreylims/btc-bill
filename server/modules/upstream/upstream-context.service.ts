import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';

import { Injectable, Logger } from '@nestjs/common';

import type { UpstreamSourceId } from '@shared/api.interface';

export interface UpstreamCallRecord {
  sourceId: UpstreamSourceId;
  ok: boolean;
  status: number | null;
  durationMs: number;
}

interface UpstreamTrace {
  traceId: string;
  calls: UpstreamCallRecord[];
}

/** 只保留前 6 后 4，禁止把完整地址写进日志 */
export function maskAddress(address: string): string {
  const value = address.trim();
  if (value.length <= 10) {
    return `${value.slice(0, 3)}…${value.slice(-2)}`;
  }
  return `${value.slice(0, 6)}…${value.slice(-4)}`;
}

@Injectable()
export class UpstreamContextService {
  private readonly logger = new Logger('UpstreamQuery');
  private readonly store = new AsyncLocalStorage<UpstreamTrace>();

  run<T>(fn: () => Promise<T>): Promise<T> {
    const trace: UpstreamTrace = { traceId: randomUUID(), calls: [] };
    return this.store.run(trace, fn);
  }

  traceId(): string {
    return this.store.getStore()?.traceId ?? randomUUID();
  }

  recordCall(call: UpstreamCallRecord): void {
    this.store.getStore()?.calls.push(call);
  }

  logQuery(params: {
    chain: string;
    address: string;
    durationMs: number;
    cacheHit: boolean;
    stale: boolean;
  }): void {
    const trace = this.store.getStore();
    const calls = trace?.calls ?? [];
    const statusText =
      calls.length === 0
        ? 'none'
        : calls.map((call) => (call.status === null ? 'ERR' : `${call.status}`)).join(',');
    this.logger.log(
      JSON.stringify({
        event: 'bill.query',
        traceId: trace?.traceId ?? null,
        chain: params.chain,
        addressMask: maskAddress(params.address),
        durationMs: params.durationMs,
        cacheHit: params.cacheHit,
        stale: params.stale,
        upstreamStatus: statusText,
        upstreamCalls: calls.map((call) => ({
          source: call.sourceId,
          ok: call.ok,
          status: call.status,
          durationMs: call.durationMs,
        })),
      }),
    );
  }
}
