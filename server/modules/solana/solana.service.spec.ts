import assert from 'node:assert/strict';
import test from 'node:test';
import { ServiceUnavailableException } from '@nestjs/common';

import type { SolanaParsedInstruction } from './solana.types';
import { SolanaService } from './solana.service';

const SYSTEM = '11111111111111111111111111111111';
const COMPUTE_BUDGET = 'ComputeBudget111111111111111111111111111111';
const MEMO = 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr';
const TOKEN_PROGRAM = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf3Ss6';

type SolanaAssembly = {
  parseAtomic: (value: unknown, field: string) => bigint;
  isSystemInstruction: (instruction: SolanaParsedInstruction) => boolean;
  isContractInstruction: (instruction: SolanaParsedInstruction) => boolean;
  extractNativeTransfers: (
    instructions: SolanaParsedInstruction[],
  ) => { source: string; destination: string; lamports: bigint }[];
};

function makeService(): SolanaAssembly {
  return new SolanaService({} as never, {} as never) as unknown as SolanaAssembly;
}

test('parseAtomic：空值按 0，数字/数字串转 bigint，非法抛不可用', () => {
  const svc = makeService();
  assert.equal(svc.parseAtomic(undefined, 'lamports'), 0n);
  assert.equal(svc.parseAtomic(null, 'lamports'), 0n);
  assert.equal(svc.parseAtomic(1500.9, 'lamports'), 1500n);
  assert.equal(svc.parseAtomic('2000', 'lamports'), 2000n);
  assert.throws(() => svc.parseAtomic(-1, 'lamports'), ServiceUnavailableException);
  assert.throws(() => svc.parseAtomic('abc', 'lamports'), ServiceUnavailableException);
});

test('isSystemInstruction：按 programId 或 program 名识别系统程序', () => {
  const svc = makeService();
  assert.equal(svc.isSystemInstruction({ programId: SYSTEM }), true);
  assert.equal(svc.isSystemInstruction({ program: 'system' }), true);
  assert.equal(svc.isSystemInstruction({ programId: TOKEN_PROGRAM }), false);
});

test('isContractInstruction：系统/计算预算/备忘单都不算合约，其余程序算合约', () => {
  const svc = makeService();
  assert.equal(svc.isContractInstruction({ programId: SYSTEM }), false);
  assert.equal(svc.isContractInstruction({ programId: COMPUTE_BUDGET }), false);
  assert.equal(svc.isContractInstruction({ programId: MEMO }), false);
  assert.equal(svc.isContractInstruction({ programId: TOKEN_PROGRAM }), true);
  assert.equal(svc.isContractInstruction({}), false);
});

test('extractNativeTransfers：只取系统转账指令，补齐来源/目的地/金额', () => {
  const svc = makeService();
  const instructions: SolanaParsedInstruction[] = [
    {
      programId: SYSTEM,
      parsed: {
        type: 'transfer',
        info: { source: 'Src1111', destination: 'Dst1111', lamports: '5000' },
      },
    },
    {
      programId: SYSTEM,
      parsed: { type: 'advanceNonce', info: {} },
    },
    {
      programId: TOKEN_PROGRAM,
      parsed: { type: 'transfer', info: { source: 'x', destination: 'y', lamports: '1' } },
    },
    {
      programId: SYSTEM,
      parsed: { type: 'transfer', info: { source: 'Src2222', lamports: '800' } },
    },
  ];

  const transfers = svc.extractNativeTransfers(instructions);
  assert.equal(transfers.length, 1);
  assert.deepEqual(transfers[0], {
    source: 'Src1111',
    destination: 'Dst1111',
    lamports: 5000n,
  });
});
