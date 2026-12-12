/**
 * 交易意图分类：把一笔 BTC 交易翻成小白能看懂的一句话。
 * 纯函数，不依赖上游；输入为已组装好的输入 / 输出脚本。
 */

export type ExplorerTxType = 'mining' | 'self-transfer' | 'transfer';

export interface ClassifyTxIo {
  address: string | null;
  valueSat: number;
  isCoinbase?: boolean;
}

export interface ClassifyTxResult {
  txType: ExplorerTxType;
  humanReadable: string;
}

const SATS_PER_BTC = 100_000_000;

const formatBtc = (sat: number): string => (sat / SATS_PER_BTC).toFixed(8);

/**
 * 规则（基础口径，只看链上输入输出地址关系）：
 * 1. 含 coinbase 输入 → 系统奖励（挖矿/打包）
 * 2. 输入与输出地址存在交集 → 自转/找零（资产仍在自己控制下）
 * 3. 其余 → 普通转账：向对方地址转移金额
 */
export function classifyTx(io: {
  inputs: ClassifyTxIo[];
  outputs: ClassifyTxIo[];
}): ClassifyTxResult {
  const { inputs, outputs } = io;

  const inputAddrs = new Set<string>();
  let hasCoinbase = false;
  for (const input of inputs) {
    if (input.isCoinbase) {
      hasCoinbase = true;
    }
    if (input.address) {
      inputAddrs.add(input.address);
    }
  }

  if (hasCoinbase) {
    return {
      txType: 'mining',
      humanReadable: '系统奖励（挖矿/打包）',
    };
  }

  const outputsToSelf = outputs.some(
    (output) => output.address !== null && inputAddrs.has(output.address),
  );
  if (outputsToSelf) {
    return {
      txType: 'self-transfer',
      humanReadable: '自转/找零（资产仍在你的控制下）',
    };
  }

  const peers = outputs.filter(
    (output): output is ClassifyTxIo & { address: string } =>
      output.address !== null && !inputAddrs.has(output.address),
  );
  const peerSat = peers.reduce((sum, output) => sum + output.valueSat, 0);
  const btcText = formatBtc(peerSat);

  let addrText: string;
  if (peers.length === 0) {
    addrText = '';
  } else if (peers.length === 1) {
    addrText = peers[0].address;
  } else {
    addrText = `${peers[0].address} 等 ${peers.length} 个地址`;
  }

  const humanReadable = addrText
    ? `普通转账：向 ${addrText} 转移 ${btcText} BTC`
    : `普通转账：转移 ${btcText} BTC`;

  return { txType: 'transfer', humanReadable };
}
