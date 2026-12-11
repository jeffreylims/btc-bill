import { Logger } from '@nestjs/common';

import {
  decodeRevert,
  type DecodedRevert,
} from './revert-decoder';

/** 链上重放结果三态：reverted=取到回退并解码；unavailable=节点取不到历史状态；not-reproduced=重放未复现失败 */
export type ReplayStatus = 'reverted' | 'unavailable' | 'not-reproduced';

export interface ReplaySuccess {
  status: 'reverted';
  decoded: DecodedRevert;
  blockHeight: number;
}

export interface ReplayUnavailable {
  status: 'unavailable';
  /** 取不到的一句话原因，落日志用，不直接当用户结论 */
  reason: string;
}

export interface ReplayNotReproduced {
  status: 'not-reproduced';
}

export type ReplayResult = ReplaySuccess | ReplayUnavailable | ReplayNotReproduced;

/** 重放一笔失败交易所需的要素 */
export interface ReplayTxInput {
  hash: string;
  from: string;
  to: string | null;
  input: string | null;
  valueWei: string;
  gasLimit: string;
  blockHeight: number;
  /** 该交易是否 gas 已耗尽（gasUsed >= gasLimit） */
  gasExhausted: boolean;
}

const RPC_DEFAULTS: Record<string, string> = {
  eth: 'https://ethereum-rpc.publicnode.com',
  bsc: 'https://bsc-rpc.publicnode.com',
};

const RPC_ENV: Record<string, string> = {
  eth: 'ETH_RPC_URL',
  bsc: 'BSC_RPC_URL',
};

const REPLAY_TIMEOUT_MS = 8_000;

function toHex(wei: string): string {
  const n = BigInt(wei || '0');
  return `0x${n.toString(16)}`;
}

/** 从 JSON-RPC 错误体里提取 revert data（0x 开头 hex） */
function extractRevertData(error: unknown): string | null {
  if (!error || typeof error !== 'object') return null;
  const data = (error as { data?: unknown }).data;
  if (typeof data === 'string') {
    return data.startsWith('0x') ? data : null;
  }
  if (data && typeof data === 'object') {
    const inner = (data as { data?: unknown }).data;
    return typeof inner === 'string' && inner.startsWith('0x') ? inner : null;
  }
  return null;
}

export class EvmReplayClient {
  private readonly logger = new Logger(EvmReplayClient.name);
  private readonly cache = new Map<string, ReplayResult>();

  /** 解析链对应的 RPC 地址：环境变量优先，兜底公共节点 */
  private rpcUrl(chain: string): string {
    const envName = RPC_ENV[chain];
    const fromEnv = envName ? process.env[envName]?.trim() ?? '' : '';
    if (fromEnv.length > 0) return fromEnv;
    return RPC_DEFAULTS[chain] ?? RPC_DEFAULTS.eth;
  }

  /**
   * 按失败交易在原块高做 eth_call 重放，取真实 revert 数据。
   * 取不到（节点无历史状态 / 超时 / 不支持）返回 unavailable，不抛错。
   */
  async replay(chain: string, tx: ReplayTxInput): Promise<ReplayResult> {
    const cached = this.cache.get(tx.hash);
    if (cached) return cached;

    let result: ReplayResult;
    try {
      result = await this.call(chain, tx);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      result = { status: 'unavailable', reason };
      this.logger.warn(
        JSON.stringify({ event: 'replay.failed', chain, hash: tx.hash, reason }),
      );
    }

    this.cache.set(tx.hash, result);
    return result;
  }

  private async call(chain: string, tx: ReplayTxInput): Promise<ReplayResult> {
    const rpcUrl = this.rpcUrl(chain);
    const call = {
      from: tx.from,
      to: tx.to ?? '0x0000000000000000000000000000000000000000',
      data: tx.input ?? '0x',
      value: toHex(tx.valueWei),
      gas: toHex(tx.gasLimit),
    };
    const blockTag = `0x${tx.blockHeight.toString(16)}`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REPLAY_TIMEOUT_MS);

    let response: Response;
    try {
      response = await fetch(rpcUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          method: 'eth_call',
          params: [call, blockTag],
          id: 1,
        }),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }

    const body = (await response.json()) as {
      result?: string;
      error?: { code?: number; message?: string; data?: unknown };
    };

    const revertData = extractRevertData(body.error);

    if (body.error) {
      const message = body.error.message ?? '';
      if (revertData) {
        const decoded = decodeRevert(revertData, tx.gasExhausted);
        return { status: 'reverted', decoded, blockHeight: tx.blockHeight };
      }
      // 节点无历史状态 / 超时 / 不支持，都按取不到处理，不抛错
      return { status: 'unavailable', reason: message };
    }

    // 重放正常返回：链上失败但当前状态未复现，不能据此说原因
    return { status: 'not-reproduced' };
  }
}
