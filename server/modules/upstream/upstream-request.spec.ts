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

function makeHealth(): UpstreamHealthService {
  return {
    beginRequest: () => ({ allowed: true, state: 'closed' }),
    recordSuccess: async () => {},
    recordFailure: async () => {},
    recordUpstreamStatus: async () => {},
    isFaulted: () => false,
  } as unknown as UpstreamHealthService;
}

function makeContext(): UpstreamContextService {
  return { recordCall: () => {} } as unknown as UpstreamContextService;
}

function makeService(http: unknown): UpstreamRequestService {
  return new UpstreamRequestService(
    http as HttpService,
    makeHealth(),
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
