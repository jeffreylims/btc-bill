import type {
  AccountAddressBill,
  AccountTxItem,
  BtcAddressBill,
  BtcTxItem,
  EthAddressBill,
  EthTxItem,
  ViewAddressGroup,
  ViewBadge,
  ViewFailure,
  ViewField,
  ViewTx,
} from '@shared/api.interface';
import {
  BTC_ADDRESS_TYPE_SHORT_LABELS,
} from '@shared/api.interface';

import {
  directionBadge,
  directionLabel,
  formatAtomic,
  formatBlockTime,
  formatDateOnly,
  formatFiat,
  formatMempoolAge,
  isMempoolStale,
  makeAmount,
  makeUnsignedAmount,
  shortenMiddle,
} from './view.shared';

const ETH_SELECTOR_METHODS: Record<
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
    name: 'swapExactETHForTokensSupportingFeeOnTransferTokens(uint256,uint256,address[],address,uint256)',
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

type EthFailureKind =
  | 'transfer'
  | 'approve'
  | 'swap'
  | 'liquidity'
  | 'gas'
  | 'unknown';

const ETH_REASONS: Record<
  EthFailureKind,
  { reason: string; action: string }
> = {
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

function classifyEthFailure(tx: EthTxItem): EthFailureKind {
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
  return ETH_SELECTOR_METHODS[selector]?.kind ?? 'unknown';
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

function buildEthFailure(tx: EthTxItem): ViewFailure | null {
  if (!tx.isError) {
    return null;
  }
  const kind = classifyEthFailure(tx);
  const fallback = ETH_REASONS[kind];
  const selector = tx.methodId?.toLowerCase() ?? '接口不提供';
  const method =
    tx.functionName?.trim() ||
    ETH_SELECTOR_METHODS[selector]?.name ||
    '接口不提供';
  const evidence = [
    `方法 ${method}`,
    `选择器 ${selector}`,
    summarizeInput(tx.input),
  ];

  // 链上重放取到 revert：用解码结果，来源标 onchain
  if (tx.replay && tx.replay.status === 'reverted') {
    return {
      source: 'onchain',
      category: tx.replay.category,
      title: '这笔交易失败了（链上重放）',
      reason: tx.replay.what,
      why: tx.replay.why,
      action: tx.replay.action,
      evidence: [
        ...evidence,
        `链上错误 ${tx.replay.rawMessage ?? selector}`,
      ],
    };
  }

  // 重放取不到（节点无历史状态 / 超时 / 未复现）：明确标注，退回方法名推测
  if (tx.replay) {
    evidence.push('链上执行结果未取到，以下为方法名推测');
    return {
      source: 'unavailable',
      category: tx.replay.category,
      title: '这笔交易失败了（链上结果未取到）',
      reason: fallback.reason,
      why: fallback.reason,
      action: fallback.action,
      evidence,
    };
  }

  // 未重放：仅按方法名推测
  return {
    source: 'heuristic',
    category: null,
    title: '这笔交易失败了（推测）',
    reason: fallback.reason,
    why: fallback.reason,
    action: fallback.action,
    evidence,
  };
}

function btcFeeOwnerText(tx: BtcTxItem): string {
  if (tx.isCoinbase || tx.feeBearer === 'none') {
    return '系统奖励，不涉及转账手续费';
  }
  return tx.feeBearer === 'counterparty'
    ? '对方承担，本地址不扣费'
    : '本地址支付';
}

function btcConfirmationText(confirmations: number): string {
  return confirmations > 0
    ? `已确认 ${confirmations} 次`
    : '还没确认，正在等矿工打包';
}

function btcBreakdown(tx: BtcTxItem): {
  receivedSat: number;
  debitSat: number;
  sentToOthersSat: number;
  changeSat: number;
} {
  const changeSat = tx.direction === 'self' ? tx.inflowSat : 0;
  const receivedSat = tx.direction === 'in' ? tx.inflowSat : changeSat;
  const debitSat =
    tx.direction === 'in' ? 0 : Math.max(0, tx.outflowSat - changeSat);
  return {
    receivedSat,
    debitSat,
    sentToOthersSat: Math.max(0, debitSat - tx.feeSat),
    changeSat,
  };
}

function btcAmountLabel(tx: BtcTxItem): string {
  if (tx.isCoinbase) {
    return '系统奖励';
  }
  if (tx.direction === 'in') {
    return '实际到账';
  }
  if (tx.direction === 'out') {
    return '实际扣款（含手续费）';
  }
  return '净变化';
}

function describeBtcTx(tx: BtcTxItem): string {
  const money = btcBreakdown(tx);
  const status = btcConfirmationText(tx.confirmations);
  const rbf = tx.rbfSignaled
    ? '；这笔交易带 RBF 标记，确认前可能被另一笔更高手续费的交易替换'
    : '';
  const ending = `${rbf}；${status}。`;
  if (tx.isCoinbase) {
    return `这是区块出块奖励：系统新发行 ${formatAtomic(
      BigInt(tx.inflowSat),
      8,
    )} BTC 发给矿工，不是有人转给你，不计作转账收入${ending}`;
  }
  if (tx.direction === 'in') {
    return `收到 ${formatAtomic(BigInt(money.receivedSat), 8)} BTC，手续费由付款方承担，本地址不扣费${ending}`;
  }
  if (tx.direction === 'out') {
    return `实际从本地址扣掉 ${formatAtomic(
      BigInt(money.debitSat),
      8,
    )} BTC，其中转给对方 ${formatAtomic(
      BigInt(money.sentToOthersSat),
      8,
    )} BTC、手续费 ${formatAtomic(BigInt(tx.feeSat), 8)} BTC${ending}`;
  }
  return `自己转给自己，实际只花掉手续费 ${formatAtomic(
    BigInt(tx.feeSat),
    8,
  )} BTC，${formatAtomic(BigInt(money.changeSat), 8)} BTC 找零转回${ending}`;
}

function btcInputTypeText(tx: BtcTxItem): string {
  if (tx.inputAddresses.length === 0) {
    return '—';
  }
  const grouped = new Map<string, { count: number; hasSelf: boolean }>();
  for (const input of tx.inputAddresses) {
    const key = BTC_ADDRESS_TYPE_SHORT_LABELS[input.type];
    const current = grouped.get(key) ?? { count: 0, hasSelf: false };
    current.count += 1;
    current.hasSelf = current.hasSelf || input.isSelf;
    grouped.set(key, current);
  }
  return Array.from(grouped.entries())
    .map(([label, value]) => {
      const countText = value.count > 1 ? `×${value.count}` : '';
      const selfText = value.hasSelf ? '（本地址）' : '';
      return `${label}${countText}${selfText}`;
    })
    .join('、');
}

function btcAddressGroups(tx: BtcTxItem): ViewAddressGroup[] {
  return [
    {
      title: '输入地址',
      emptyText: '这笔交易没有可展示的输入地址。',
      rows: tx.inputAddresses.map((item) => ({
        address: item.address,
        label: `${BTC_ADDRESS_TYPE_SHORT_LABELS[item.type]}${
          item.isSelf ? ' · 本地址' : ''
        }`,
        amount: formatAtomic(BigInt(item.valueSat), 8),
        isSelf: item.isSelf,
      })),
    },
    {
      title: '输出地址',
      emptyText: '这笔交易没有可展示的输出地址。',
      rows: tx.outputAddresses.map((item) => ({
        address: item.address,
        label: `${BTC_ADDRESS_TYPE_SHORT_LABELS[item.type]}${
          item.isSelf ? ' · 本地址' : ''
        }`,
        amount: formatAtomic(BigInt(item.valueSat), 8),
        isSelf: item.isSelf,
      })),
    },
  ];
}

export function buildBtcTx(
  tx: BtcTxItem,
  bill: BtcAddressBill,
  nowMs: number,
): ViewTx {
  const label = directionLabel(tx.direction, tx.isCoinbase, false, false);
  const badge = directionBadge(tx.direction, label);
  const badges: ViewBadge[] = [];
  if (tx.rbfSignaled && !tx.confirmed) {
    badges.push({ label: '可被替换', tone: 'pending' });
  }
  if (tx.isCoinbase) {
    badges.push({ label: '系统奖励', tone: 'primary' });
  }
  const status: ViewBadge = tx.confirmed
    ? { label: '已确认', tone: 'neutral' }
    : { label: '待打包', tone: 'pending' };
  const amount = makeAmount(
    tx.direction === 'in'
      ? tx.inflowSat
      : tx.direction === 'out'
        ? -tx.outflowSat
        : tx.netSat,
    8,
    'BTC',
    tx.direction === 'in'
      ? 'income'
      : tx.direction === 'out'
        ? 'expense'
        : tx.isCoinbase
          ? 'primary'
          : 'self',
  );
  const fee = makeUnsignedAmount(tx.feeSat, 8, 'BTC', 'neutral');
  const net = makeAmount(tx.netSat, 8, 'BTC');
  const fields: ViewField[] = [
    {
      label: '金额口径',
      value: `${amount.signedDisplay} BTC`,
      hint: btcAmountLabel(tx),
      tone: amount.tone,
    },
    {
      label: '手续费',
      value: `${fee.display} BTC`,
      hint: btcFeeOwnerText(tx),
      tone: 'neutral',
    },
    {
      label: '净变化',
      value: `${net.signedDisplay} BTC`,
      hint: '本地址在这笔交易里的实际变化',
      tone: net.tone,
    },
    {
      label: '确认状态',
      value: btcConfirmationText(tx.confirmations),
      hint: tx.confirmed ? '已写入区块' : '还没上链',
      tone: tx.confirmed ? 'neutral' : 'pending',
    },
    {
      label: '区块高度',
      value:
        tx.blockHeight === null
          ? '待打包'
          : tx.blockHeight.toLocaleString('zh-CN'),
      hint: null,
      tone: 'neutral',
    },
    {
      label: '输入地址类型',
      value: btcInputTypeText(tx),
      hint: null,
      tone: 'neutral',
    },
  ];
  const pendingHint =
    !tx.confirmed && tx.mempoolSeenAt !== null
      ? isMempoolStale(tx.mempoolSeenAt, nowMs)
        ? '这笔待打包交易已经超过 24 小时，手续费可能给低了，矿工暂时不愿打包。'
        : `已等待 ${formatMempoolAge(tx.mempoolSeenAt, nowMs)}`
      : null;
  return {
    key: tx.txid,
    hash: tx.txid,
    direction: tx.direction,
    directionBadge: badge,
    badges,
    amount,
    amountLabel: btcAmountLabel(tx),
    summary: describeBtcTx(tx),
    status,
    timeText: tx.confirmed ? formatBlockTime(tx.blockTime) : '待打包',
    confirmationText: btcConfirmationText(tx.confirmations),
    confirmations: tx.confirmations,
    fee,
    feeLabel: '手续费',
    feeOwnerText: btcFeeOwnerText(tx),
    feeDetailText: null,
    blockHeightText:
      tx.blockHeight === null
        ? '待打包'
        : tx.blockHeight.toLocaleString('zh-CN'),
    net,
    fields,
    notes: tx.rbfSignaled
      ? ['这笔交易带 RBF 标记，确认前可能被更高手续费的交易替换。']
      : [],
    from: tx.inputAddresses[0]?.address ?? null,
    to: tx.outputAddresses[0]?.address ?? null,
    toFallback: null,
    addressGroups: btcAddressGroups(tx),
    failure: null,
    contractLabel: null,
    contractAddress: null,
    isPending: !tx.confirmed,
    pendingHint,
    explorerUrl: bill.dataSourceName.includes('mempool')
      ? `https://mempool.space/tx/${tx.txid}`
      : `https://blockstream.info/tx/${tx.txid}`,
  };
}

function ethAmountText(tx: EthTxItem): string {
  if (tx.direction === 'in') {
    return `+${formatAtomic(BigInt(tx.inflowWei), 18)}`;
  }
  if (tx.direction === 'out') {
    return `-${formatAtomic(BigInt(tx.outflowWei), 18)}`;
  }
  const net = BigInt(tx.netWei);
  return `${net >= 0n ? '+' : '-'}${formatAtomic(
    net < 0n ? -net : net,
    18,
  )}`;
}

function ethAmountLabel(tx: EthTxItem): string {
  if (tx.isError && tx.direction === 'in') {
    return '转账失败，未到账';
  }
  if (tx.isError) {
    return '转账失败，只扣 gas';
  }
  if (tx.direction === 'in') {
    return tx.isSpecialInflow ? '特殊转入到账' : '实际到账';
  }
  if (tx.direction === 'out') {
    return '实际扣款（含 gas）';
  }
  return '实际净变化（只扣 gas）';
}

function describeEthTx(tx: EthTxItem, symbol: string): string {
  if (tx.isError) {
    return tx.direction === 'out' || tx.direction === 'self'
      ? `这笔交易执行失败，转账金额没有生效，但本地址仍支付了 ${formatAtomic(
          BigInt(tx.gasFeeWei),
          18,
        )} ${symbol} 的 gas 费。`
      : '这笔交易执行失败，转账金额没有生效，gas 由发送方支付。';
  }
  if (tx.direction === 'in') {
    if (tx.isSpecialInflow) {
      return `收到 ${formatAtomic(
        BigInt(tx.inflowWei),
        18,
      )} ${symbol} 的特殊转入（带合约方法调用，如空投 / 合约派发），gas 由发送方支付。`;
    }
    return `收到 ${formatAtomic(BigInt(tx.inflowWei), 18)} ${symbol}，gas 由发送方支付。`;
  }
  if (tx.direction === 'out') {
    return `转出 ${formatAtomic(
      BigInt(tx.valueWei),
      18,
    )} ${symbol}，另付 gas ${formatAtomic(
      BigInt(tx.gasFeeWei),
      18,
    )} ${symbol}，共扣 ${formatAtomic(BigInt(tx.outflowWei), 18)} ${symbol}。`;
  }
  return `资金转回本地址，转账金额不变，实际只扣 gas ${formatAtomic(
    BigInt(tx.gasFeeWei),
    18,
  )} ${symbol}。`;
}

function ethFeeOwnerText(tx: EthTxItem): string {
  if (tx.feeBearer === 'self') {
    return '本地址支付';
  }
  if (tx.feeBearer === 'counterparty') {
    return '发送方支付';
  }
  return '—';
}

function gweiText(wei: string): string {
  const value = Number(BigInt(wei)) / 1e9;
  return value.toLocaleString('zh-CN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function buildEthTx(
  tx: EthTxItem,
  symbol = 'ETH',
  explorerTxUrlTemplate: string | null = null,
): ViewTx {
  const special = tx.isSpecialInflow && tx.direction === 'in';
  const directionText = directionLabel(tx.direction, false, false, false);
  const badge = directionBadge(tx.direction, directionText);
  const badges: ViewBadge[] = [];
  if (special) {
    badges.push({ label: '特殊转入', tone: 'primary' });
  }
  const status: ViewBadge = tx.isError
    ? { label: '交易失败', tone: 'expense' }
    : { label: '交易成功', tone: 'neutral' };
  const amountRaw =
    tx.direction === 'in'
      ? BigInt(tx.inflowWei)
      : tx.direction === 'out'
        ? -BigInt(tx.outflowWei)
        : BigInt(tx.netWei);
  const amountTone =
    tx.direction === 'in' && !tx.isError
      ? 'income'
      : tx.direction === 'out' || tx.isError
        ? 'expense'
        : 'self';
  const amount = makeAmount(amountRaw, 18, symbol, amountTone);
  const fee = makeUnsignedAmount(tx.gasFeeWei, 18, symbol);
  const net = makeAmount(tx.netWei, 18, symbol);
  const fields: ViewField[] = [
    {
      label: '金额口径',
      value: `${amount.signedDisplay} ${symbol}`,
      hint: ethAmountLabel(tx),
      tone: amount.tone,
    },
    {
      label: 'Gas 费',
      value: `${fee.display} ${symbol}`,
      hint: ethFeeOwnerText(tx),
      tone: 'neutral',
    },
    {
      label: 'Gas 用量',
      value: BigInt(tx.gasUsed).toLocaleString('zh-CN'),
      hint: `上限 ${BigInt(tx.gasLimit).toLocaleString('zh-CN')}`,
      tone: 'neutral',
    },
    {
      label: 'Gas 价格',
      value: `${gweiText(tx.gasPriceWei)} gwei`,
      hint: null,
      tone: 'neutral',
    },
    {
      label: 'Nonce',
      value: tx.nonce,
      hint: null,
      tone: 'neutral',
    },
    {
      label: '确认数',
      value: `${tx.confirmations.toLocaleString('zh-CN')} 次`,
      hint: null,
      tone: 'neutral',
    },
    {
      label: '区块高度',
      value: tx.blockHeight.toLocaleString('zh-CN'),
      hint: null,
      tone: 'neutral',
    },
    {
      label: '方法',
      value: tx.functionName ?? tx.methodId ?? '普通转账',
      hint: tx.methodId,
      tone: 'neutral',
    },
  ];
  return {
    key: tx.hash,
    hash: tx.hash,
    direction: tx.direction,
    directionBadge: badge,
    badges,
    amount,
    amountLabel: ethAmountLabel(tx),
    summary: describeEthTx(tx, symbol),
    status,
    timeText: formatBlockTime(tx.blockTime),
    confirmationText: `${tx.confirmations.toLocaleString('zh-CN')} 次确认`,
    confirmations: tx.confirmations,
    fee,
    feeLabel: 'gas',
    feeOwnerText: ethFeeOwnerText(tx),
    feeDetailText: null,
    blockHeightText: tx.blockHeight.toLocaleString('zh-CN'),
    net,
    fields,
    notes: tx.isError
      ? ['转账金额没有生效；本地址实际支付的 gas 仍会计入扣款。']
      : [],
    from: tx.from,
    to: tx.to,
    toFallback: tx.to === null ? '合约创建' : null,
    addressGroups: [],
    failure: buildEthFailure(tx),
    contractLabel: null,
    contractAddress: null,
    isPending: false,
    pendingHint: null,
    explorerUrl: explorerTxUrlTemplate
      ? explorerTxUrlTemplate.replace('{hash}', tx.hash)
      : null,
  };
}

function accountAmountText(tx: AccountTxItem, decimals: number): string {
  if (tx.direction === null) {
    return '—';
  }
  if (tx.isError && tx.direction === 'in') {
    return formatAtomic(0n, decimals);
  }
  if (tx.direction === 'in') {
    return `+${formatAtomic(BigInt(tx.inflowAtomic), decimals)}`;
  }
  if (tx.direction === 'out') {
    return `-${formatAtomic(BigInt(tx.outflowAtomic), decimals)}`;
  }
  const net = BigInt(tx.netAtomic);
  return `${net >= 0n ? '+' : '-'}${formatAtomic(
    net < 0n ? -net : net,
    decimals,
  )}`;
}

function accountAmountLabel(
  tx: AccountTxItem,
  feeLabel: string,
): string {
  if (tx.isError && tx.isContractTransfer) {
    return `合约调用失败，只扣${feeLabel}`;
  }
  if (tx.isContractTransfer && tx.direction === null) {
    return '合约/代币转账，金额未纳入';
  }
  if (tx.isError && tx.direction === 'in') {
    return '转账失败，未到账';
  }
  if (tx.isError) {
    return `转账失败，只扣${feeLabel}`;
  }
  if (tx.direction === 'in') {
    return '实际到账';
  }
  if (tx.direction === 'out') {
    return tx.isContractTransfer
      ? `合约调用，只计${feeLabel}`
      : `实际扣款（含${feeLabel}）`;
  }
  if (tx.direction === 'self') {
    return `实际净变化（只扣${feeLabel}）`;
  }
  return '金额未纳入';
}

function describeAccountTx(
  tx: AccountTxItem,
  bill: AccountAddressBill,
): string {
  const fee = formatAtomic(BigInt(tx.feeAtomic), bill.decimals);
  if (tx.isContractTransfer) {
    const parts = [
      `这笔是合约/代币转账，本版只统计 ${bill.symbol} 主币，合约内部金额未纳入。`,
    ];
    if (tx.feeBearer === 'self' && BigInt(tx.feeAtomic) > 0n) {
      parts.push(`本地址实际支付了 ${fee} ${bill.symbol} ${bill.feeLabel}。`);
    }
    if (tx.isError) {
      parts.push('交易执行失败，转账金额没有生效。');
    }
    return parts.join('');
  }
  if (tx.isError) {
    return tx.direction === 'out' || tx.direction === 'self'
      ? `这笔交易执行失败，转账金额没有生效，但本地址仍支付了 ${fee} ${bill.symbol} ${bill.feeLabel}。`
      : `这笔交易执行失败，转账金额没有到账，${bill.feeLabel}由发送方支付。`;
  }
  if (tx.direction === 'in') {
    return `收到 ${formatAtomic(
      BigInt(tx.inflowAtomic),
      bill.decimals,
    )} ${bill.symbol}，${bill.feeLabel}由发送方支付。`;
  }
  if (tx.direction === 'out') {
    return `转出 ${formatAtomic(
      BigInt(tx.valueAtomic),
      bill.decimals,
    )} ${bill.symbol}，另付${bill.feeLabel} ${fee} ${
      bill.symbol
    }，共扣 ${formatAtomic(
      BigInt(tx.outflowAtomic),
      bill.decimals,
    )} ${bill.symbol}。`;
  }
  if (tx.direction === 'self') {
    return `资金转回本地址，本金不变，实际只付${bill.feeLabel} ${fee} ${bill.symbol}。`;
  }
  return '这笔交易没有可识别的原生主币收付，金额未纳入合计。';
}

function accountFeeDetailText(
  tx: AccountTxItem,
  bill: AccountAddressBill,
): string | null {
  if (!tx.feeParts || tx.feeParts.length === 0) {
    return null;
  }
  return tx.feeParts
    .map(
      (part) =>
        `${part.label} ${formatAtomic(BigInt(part.atomic), bill.decimals)} ${
          bill.symbol
        }`,
    )
    .join(' · ');
}

function accountFeeOwnerText(
  tx: AccountTxItem,
  feeLabel: string,
): string {
  if (tx.feeBearer === 'self') {
    return `本地址支付${feeLabel}`;
  }
  if (tx.feeBearer === 'counterparty') {
    return '发送方支付';
  }
  return '—';
}

function accountFailure(tx: AccountTxItem): ViewFailure | null {
  if (!tx.isError) {
    return null;
  }
  return {
    source: 'heuristic',
    category: null,
    title: '这笔交易失败了',
    reason: tx.failureReason ?? tx.statusText ?? '接口不提供具体原因',
    why: '接口未返回可解码的失败原因，按交易状态归类。',
    action:
      '转账金额没有生效；如果本地址是发送方，实际支付的费用仍会计入扣款。',
    evidence: [
      `执行状态 ${tx.statusText}`,
      `原始类型 ${tx.rawType ?? '接口不提供'}`,
    ],
  };
}

export function buildAccountTx(
  tx: AccountTxItem,
  bill: AccountAddressBill,
): ViewTx {
  const label = directionLabel(tx.direction, false, false, tx.isError);
  const badge = directionBadge(tx.direction, label);
  const badges: ViewBadge[] = [];
  if (tx.isContractTransfer) {
    badges.push({ label: '合约/代币', tone: 'primary' });
  }
  const status: ViewBadge = tx.isError
    ? { label: '交易失败', tone: 'expense' }
    : { label: '交易成功', tone: 'neutral' };
  const amountRaw =
    tx.direction === null
      ? 0n
      : tx.direction === 'in'
        ? BigInt(tx.inflowAtomic)
        : tx.direction === 'out'
          ? -BigInt(tx.outflowAtomic)
          : BigInt(tx.netAtomic);
  const amountTone =
    tx.direction === 'in' && !tx.isError
      ? 'income'
      : tx.direction === 'out' || tx.isError
        ? 'expense'
        : tx.direction === 'self'
          ? 'self'
          : 'neutral';
  const amount = makeAmount(
    amountRaw,
    bill.decimals,
    bill.symbol,
    amountTone,
  );
  amount.display =
    tx.direction === null || (tx.isError && tx.direction === 'in')
      ? '—'
      : amount.display;
  amount.signedDisplay =
    tx.direction === null || (tx.isError && tx.direction === 'in')
      ? '—'
      : accountAmountText(tx, bill.decimals);
  const fee = makeUnsignedAmount(tx.feeAtomic, bill.decimals, bill.symbol);
  const net = makeAmount(tx.netAtomic, bill.decimals, bill.symbol);
  const fields: ViewField[] = [
    {
      label: '金额口径',
      value:
        tx.direction === null
          ? '未纳入'
          : `${accountAmountText(tx, bill.decimals)} ${bill.symbol}`,
      hint: accountAmountLabel(tx, bill.feeLabel),
      tone: amount.tone,
    },
    {
      label: bill.feeLabel,
      value: `${fee.display} ${bill.symbol}`,
      hint: accountFeeOwnerText(tx, bill.feeLabel),
      tone: 'neutral',
    },
    {
      label: '净变化',
      value: `${net.signedDisplay} ${bill.symbol}`,
      hint: '本地址在这笔交易里的实际变化',
      tone: net.tone,
    },
    {
      label: '执行状态',
      value: tx.statusText || (tx.isError ? '失败' : '成功'),
      hint: tx.failureReason,
      tone: tx.isError ? 'expense' : 'neutral',
    },
    {
      label: '确认数',
      value: `${tx.confirmations.toLocaleString('zh-CN')} 次`,
      hint: null,
      tone: 'neutral',
    },
    {
      label: bill.tipLabel,
      value: tx.blockHeight.toLocaleString('zh-CN'),
      hint: null,
      tone: 'neutral',
    },
    {
      label: '原始类型',
      value: tx.rawType ?? '接口不提供',
      hint: null,
      tone: 'neutral',
    },
  ];
  return {
    key: tx.hash,
    hash: tx.hash,
    direction: tx.direction,
    directionBadge: badge,
    badges,
    amount,
    amountLabel: accountAmountLabel(tx, bill.feeLabel),
    summary: describeAccountTx(tx, bill),
    status,
    timeText: formatBlockTime(tx.blockTime),
    confirmationText: `${tx.confirmations.toLocaleString('zh-CN')} 次确认`,
    confirmations: tx.confirmations,
    fee,
    feeLabel: bill.feeLabel,
    feeOwnerText: accountFeeOwnerText(tx, bill.feeLabel),
    feeDetailText: accountFeeDetailText(tx, bill),
    blockHeightText: tx.blockHeight.toLocaleString('zh-CN'),
    net,
    fields,
    notes: tx.contractNote ? [tx.contractNote] : [],
    from: tx.from,
    to: tx.to,
    toFallback: null,
    addressGroups: [],
    failure: accountFailure(tx),
    contractLabel: tx.isContractTransfer ? '合约/代币' : null,
    contractAddress: tx.contractAddress,
    isPending: false,
    pendingHint: null,
    explorerUrl: bill.explorerTxUrlTemplate
      ? bill.explorerTxUrlTemplate.replace('{hash}', tx.hash)
      : null,
  };
}

export function btcFiatText(bill: BtcAddressBill): string | null {
  if (!bill.fiatValuation) {
    return null;
  }
  return `${formatFiat(bill.fiatValuation.usd, 'USD')} · ${formatFiat(
    bill.fiatValuation.cny,
    'CNY',
  )}`;
}

export function shortHash(hash: string): string {
  return shortenMiddle(hash, 8, 6);
}

export function formatTxDate(unixSeconds: number): string {
  return formatDateOnly(new Date(unixSeconds * 1000));
}
