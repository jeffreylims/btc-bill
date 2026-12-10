import type { EthTxItem } from '@shared/api.interface';

export type EthFailureKind =
  | 'transfer'
  | 'approve'
  | 'swap'
  | 'liquidity'
  | 'gas'
  | 'unknown';

export interface EthFailureExplanation {
  kind: EthFailureKind;
  reason: string;
  action: string;
  evidence: string;
}

const SELECTOR_METHODS: Record<
  string,
  { name: string; kind: EthFailureKind }
> = {
  '0xa9059cbb': { name: 'transfer(address,uint256)', kind: 'transfer' },
  '0x23b872dd': {
    name: 'transferFrom(address,address,uint256)',
    kind: 'transfer',
  },
  '0x095ea7b3': { name: 'approve(address,uint256)', kind: 'approve' },
  '0x38ed1739': {
    name: 'swapExactTokensForTokens(uint256,uint256,address[],address,uint256)',
    kind: 'swap',
  },
  '0x7ff36ab5': {
    name: 'swapExactETHForTokens(uint256,address[],address,uint256)',
    kind: 'swap',
  },
  '0x18cbafe5': {
    name: 'swapExactTokensForETH(uint256,uint256,address[],address,uint256)',
    kind: 'swap',
  },
  '0x791ac947': {
    name: 'swapExactTokensForETHSupportingFeeOnTransferTokens(uint256,uint256,address[],address,uint256)',
    kind: 'swap',
  },
  '0x5c11d795': {
    name: 'swapExactTokensForTokensSupportingFeeOnTransferTokens(uint256,uint256,address[],address,uint256)',
    kind: 'swap',
  },
  '0xfb3bdb41': {
    name: 'swapETHForExactTokens(uint256,address[],address,uint256)',
    kind: 'swap',
  },
  '0x8803dbee': {
    name: 'swapTokensForExactTokens(uint256,uint256,address[],address,uint256)',
    kind: 'swap',
  },
  '0x4a25d94a': {
    name: 'swapTokensForExactETH(uint256,uint256,address[],address,uint256)',
    kind: 'swap',
  },
  '0xb6f9de95': {
    name: 'swapExactETHForTokensSupportingFeeOnTransferTokens(uint256,address[],address,uint256)',
    kind: 'swap',
  },
  '0xe8e33700': {
    name: 'addLiquidity(address,address,uint256,uint256,uint256,uint256,address,uint256)',
    kind: 'liquidity',
  },
  '0xf305d719': {
    name: 'addLiquidityETH(address,uint256,uint256,uint256,address,uint256)',
    kind: 'liquidity',
  },
  '0x12aa3caf': { name: 'swap(...)', kind: 'swap' },
};

const REASONS: Record<EthFailureKind, { reason: string; action: string }> = {
  transfer: {
    reason:
      '代币余额不够，或这个代币合约限制了这次转账（部分代币会拉黑地址）。',
    action:
      '先确认钱包里这个代币的余额够不够，并确认收款地址没有被代币合约限制；换小额再试，仍失败就联系代币发行方。',
  },
  approve: {
    reason:
      '代币合约拒绝了这次授权，常见于合约暂停、地址被限制或授权参数不合法。',
    action:
      '先确认代币合约状态和授权对象地址，再重新发起授权；仍然失败就联系代币发行方。',
  },
  swap: {
    reason: '滑点设太低或价格变动太快，成交价达不到你设的下限。',
    action:
      '把滑点从 0.5% 调到 1%~2% 再试；如果价格波动很大，先刷新报价再提交。',
  },
  liquidity: {
    reason: '代币授权额度不够，或其中一个币余额不足。',
    action:
      '先分别确认两种代币的余额和授权额度，补足授权后再重试。',
  },
  gas: {
    reason:
      '这笔合约调用把 gas 用完了，合约执行没走完，通常不是合约明确拒绝。',
    action:
      '把 gas 上限调高（比如提高 20%~50%）后重试；如果是 DApp 自动估算的，先在钱包里手动调高 gas limit。',
  },
  unknown: {
    reason: '这笔合约调用被拒绝，具体原因接口不提供（推测）。',
    action:
      '先在区块浏览器打开这笔交易，查看 Internal Txns 和 Logs；如果是你发起的操作，直接联系对应 DApp 或合约方确认。',
  },
};

function isGasExhausted(tx: EthTxItem): boolean {
  try {
    const used = BigInt(tx.gasUsed);
    const limit = BigInt(tx.gasLimit);
    return limit > 0n && used >= limit;
  } catch {
    return false;
  }
}

function classifyFailure(tx: EthTxItem): EthFailureKind {
  if (isGasExhausted(tx)) {
    return 'gas';
  }

  const name = (tx.functionName ?? '').trim();
  if (/^transferFrom\b/i.test(name) || /^transfer\b/i.test(name)) {
    return 'transfer';
  }
  if (/^approve\b/i.test(name)) {
    return 'approve';
  }
  if (/^addLiquidity/i.test(name)) {
    return 'liquidity';
  }
  if (/^swap/i.test(name)) {
    return 'swap';
  }

  const selector = tx.methodId?.toLowerCase() ?? '';
  return SELECTOR_METHODS[selector]?.kind ?? 'unknown';
}

function summarizeWord(word: string): string {
  const trimmed = word.replace(/^0+/, '');
  if (!trimmed) {
    return '0';
  }
  return trimmed.length <= 12
    ? `0x${trimmed}`
    : `0x${trimmed.slice(0, 6)}…${trimmed.slice(-6)}`;
}

function summarizeInput(input: string | null): string {
  if (!input) {
    return '参数摘要：接口不提供';
  }

  const hex = input.toLowerCase().startsWith('0x')
    ? input.slice(2)
    : input;
  const argsHex = hex.slice(8);
  if (!argsHex) {
    return '参数摘要：无';
  }

  const words: string[] = [];
  for (let index = 0; index < argsHex.length; index += 64) {
    words.push(argsHex.slice(index, index + 64));
  }
  const shown = words
    .slice(0, 4)
    .map(
      (word: string, index: number) =>
        `#${index + 1} ${summarizeWord(word)}`,
    );
  const more = words.length > 4 ? ` 等 ${words.length} 段` : '';
  return `参数摘要：${words.length} 段，${shown.join('，')}${more}`;
}

function buildEvidence(tx: EthTxItem): string {
  const selector = tx.methodId?.toLowerCase() ?? '接口不提供';
  const method =
    tx.functionName?.trim() ||
    SELECTOR_METHODS[selector]?.name ||
    '接口不提供';
  return `方法 ${method} · 选择器 ${selector} · ${summarizeInput(tx.input)}`;
}

export function getEthFailureExplanation(
  tx: EthTxItem,
): EthFailureExplanation | null {
  if (!tx.isError) {
    return null;
  }

  const kind = classifyFailure(tx);
  return {
    kind,
    reason: REASONS[kind].reason,
    action: REASONS[kind].action,
    evidence: buildEvidence(tx),
  };
}
