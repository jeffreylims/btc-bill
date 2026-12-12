import assert from 'node:assert/strict';
import test from 'node:test';
import { of, throwError } from 'rxjs';

import { HttpService } from '@nestjs/axios';

import { UpstreamContextService } from './upstream-context.service.ts';
import { UpstreamHealthService } from './upstream-health.service.ts';
import {
  UpstreamRequestService,
  UpstreamUnavailableError,
} from './upstream-request.service.ts';

const SOURCE = 'btc-primary' as const;

function makeHealth(options: { allowed?: boolean; faulted?: boolean } = {}): UpstreamHealthService {
  const { allowed = true, faulted = false } = options;
  return {
    beginRequest: () => ({ allowed, state: allowed ? 'closed' : 'open' }),
    recordSuccess: async () => {},
    recordFailure: async () => {},
    recordUpstreamStatus: async () => {},
    isFaulted: () => faulted,
  } as unknown as UpstreamHealthService;
}

function makeContext(): UpstreamContextService {
  return { recordCall: () => {} } as unknown as UpstreamContextService;
}

function makeService(http: unknown, health?: UpstreamHealthService): UpstreamRequestService {
  return new UpstreamRequestService(
    http as HttpService,
    health ?? makeHealth(),
    makeContext(),
  );
}

function axiosError(status: number | null, code?: string) {
  return {
    isAxiosError: true,
    response: status === null ? null : { status },
    code: code ?? 'ERR',
  };
}

test('上游成功：返回数据与状态，不抛错', async () => {
  const http = {
    request: () => of({ data: { block: 800_000 }, status: 200 }),
  };
  const service = makeService(http);
  const res = await service.request({ sourceId: SOURCE, path: '/blocks/tip/height' });
  assert.equal(res.status, 200);
  assert.deepEqual(res.data, { block: 800_000 });
});

test('5xx 可重试，两次都失败后抛不可用错误，kind=status', async () => {
  const http = {
    request: () => throwError(() => axiosError(500)),
  };
  const service = makeService(http);
  await assert.rejects(
    () => service.request({ sourceId: SOURCE, path: '/x' }),
    (err: unknown) => {
      assert.ok(err instanceof UpstreamUnavailableError);
      assert.equal((err as UpstreamUnavailableError).kind, 'status');
      assert.equal((err as UpstreamUnavailableError).upstreamStatus, 500);
      return true;
    },
  );
});

test('4xx 不重试，直接抛不可用错误，kind=status', async () => {
  const http = {
    request: () => throwError(() => axiosError(400)),
  };
  const service = makeService(http);
  await assert.rejects(
    () => service.request({ sourceId: SOURCE, path: '/x' }),
    (err: unknown) => {
      assert.ok(err instanceof UpstreamUnavailableError);
      assert.equal((err as UpstreamUnavailableError).kind, 'status');
      assert.equal((err as UpstreamUnavailableError).upstreamStatus, 400);
      return true;
    },
  );
});

test('超时/网络错误：无上游状态码，kind=timeout', async () => {
  const http = {
    request: () => throwError(() => axiosError(null, 'ECONNABORTED')),
  };
  const service = makeService(http);
  await assert.rejects(
    () => service.request({ sourceId: SOURCE, path: '/x' }),
    (err: unknown) => {
      assert.ok(err instanceof UpstreamUnavailableError);
      assert.equal((err as UpstreamUnavailableError).kind, 'timeout');
      assert.equal((err as UpstreamUnavailableError).upstreamStatus, null);
      return true;
    },
  );
});

test('熔断打开：直接拒绝，不再发起上游请求，kind=circuit_open', async () => {
  let calls = 0;
  const http = {
    request: () => {
      calls += 1;
      return of({ data: {}, status: 200 });
    },
  };
  const service = makeService(http, makeHealth({ allowed: false }));
  await assert.rejects(
    () => service.request({ sourceId: SOURCE, path: '/x' }),
    (err: unknown) => {
      assert.ok(err instanceof UpstreamUnavailableError);
      assert.equal((err as UpstreamUnavailableError).kind, 'circuit_open');
      assert.equal((err as UpstreamUnavailableError).upstreamStatus, null);
      return true;
    },
  );
  assert.equal(calls, 0);
});

test('故障注入：标记 fault_injected，状态记 503，不发起上游请求', async () => {
  let calls = 0;
  const http = {
    request: () => {
      calls += 1;
      return of({ data: {}, status: 200 });
    },
  };
  const service = makeService(http, makeHealth({ faulted: true }));
  await assert.rejects(
    () => service.request({ sourceId: SOURCE, path: '/x' }),
    (err: unknown) => {
      assert.ok(err instanceof UpstreamUnavailableError);
      assert.equal((err as UpstreamUnavailableError).kind, 'fault_injected');
      assert.equal((err as UpstreamUnavailableError).upstreamStatus, 503);
      return true;
    },
  );
  assert.equal(calls, 0);
});

test('无超时码的网络错误：kind=network，无上游状态码', async () => {
  const http = {
    request: () => throwError(() => axiosError(null, 'ERR_NETWORK')),
  };
  const service = makeService(http);
  await assert.rejects(
    () => service.request({ sourceId: SOURCE, path: '/x' }),
    (err: unknown) => {
      assert.ok(err instanceof UpstreamUnavailableError);
      assert.equal((err as UpstreamUnavailableError).kind, 'network');
      assert.equal((err as UpstreamUnavailableError).upstreamStatus, null);
      return true;
    },
  );
});

test('429 可重试，两次都被限流后抛 status=429，上游共调两次', async () => {
  let calls = 0;
  const http = {
    request: () => {
      calls += 1;
      return throwError(() => axiosError(429));
    },
  };
  const service = makeService(http);
  await assert.rejects(
    () => service.request({ sourceId: SOURCE, path: '/x' }),
    (err: unknown) => {
      assert.ok(err instanceof UpstreamUnavailableError);
      assert.equal((err as UpstreamUnavailableError).kind, 'status');
      assert.equal((err as UpstreamUnavailableError).upstreamStatus, 429);
      return true;
    },
  );
  assert.equal(calls, 2);
});

test('首次 5xx 重试，第二次成功即返回成功数据', async () => {
  let calls = 0;
  const http = {
    request: () => {
      calls += 1;
      return calls === 1
        ? throwError(() => axiosError(500))
        : of({ data: { ok: true }, status: 200 });
    },
  };
  const service = makeService(http);
  const res = await service.request<{ ok: boolean }>({
    sourceId: SOURCE,
    path: '/x',
  });
  assert.equal(calls, 2);
  assert.equal(res.status, 200);
  assert.deepEqual(res.data, { ok: true });
});
