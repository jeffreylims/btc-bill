import type {
  TokenAsset,
  TokenFlow,
  TokenFlowState,
  TokenTx,
  TokenTxKind,
} from '@shared/api.interface';
import { formatAtomic, toBigInt } from '@server/modules/bill-view/view.shared';

/** ERC-20 / BEP-20 approve 的选择器：approve(address,uint256) */
export const EVM_APPROVE_SELECTOR = '0x095ea7b3';

/**
 * 稳定币符号白名单：锚定美元，价格可按 1 USD 参考。
 * 非白名单代币不在这里假设价格，估值留空。
 */
const STABLE_SYMBOLS = new Set([
  'USDT',
  'USDC',
  'DAI',
  'BUSD',
  'TUSD',
  'USDD',
  'FDUSD',
  'USDP',
  'USD1',
  'USDN',
]);

export interface RawEvmTokenTx {
  hash: string;
  from: string;
  to: string | null;
  contractAddress: string;
  tokenName: string;
  tokenSymbol: string;
  tokenDecimal: string;
  value: string;
  blockNumber: string;
  timeStamp: string;
  methodId?: string | null;
  isError?: string;
  txreceipt_status?: string;
}

export interface RawTokenBalance {
  contractAddress: string;
  name: string;
  symbol: string;
  decimals: number;
  balanceAtomic: string;
}

/** TRC-20 转账记录（tronscanapi token_trc20/transfers 单条），最小必需字段 */
export interface RawTronTokenTransfer {
  transaction_id: string;
  status?: number;
  block_ts?: number;
  from_address?: string;
  to_address?: string;
  quant?: string;
  contract_address?: string;
  event_type?: string;
  contractRet?: string;
  revert?: boolean;
  approval_amount?: string;
  tokenInfo?: {
    tokenId?: string;
    tokenAbbr?: string;
    tokenName?: string;
    tokenDecimal?: number | string;
  };
}

/** 判断 TRC-20 记录是否失败：回执非成功 / revert 标记 / status 非 0 任一命中 */
function isTronFailed(raw: RawTronTokenTransfer): boolean {
  if (raw.revert === true) return true;
  if (typeof raw.contractRet === 'string' && raw.contractRet !== 'SUCCESS') {
    return true;
  }
  if (typeof raw.status === 'number' && raw.status !== 0) return true;
  return false;
}

/** 是否为授权（approve）事件：Approval 类型，或带出非零授权额度 */
function isTronApproval(raw: RawTronTokenTransfer): boolean {
  if (raw.event_type === 'Approval') return true;
  if (
    typeof raw.approval_amount === 'string' &&
    raw.approval_amount !== '' &&
    raw.approval_amount !== '0'
  ) {
    return true;
  }
  return false;
}

/** 归类一笔 TRC-20 流水；失败单独归 failed，地址原样保留（base58 区分大小写） */
export function classifyTronTokenTx(
  raw: RawTronTokenTransfer,
  address: string,
): TokenTx {
  const from = raw.from_address ?? null;
  const to = raw.to_address ?? null;
  const isError = isTronFailed(raw);
  const fromSelf = from === address;
  const toSelf = to === address;

  let kind: TokenTxKind;
  if (isError) {
    kind = 'failed';
  } else if (isTronApproval(raw)) {
    kind = 'approve';
  } else if (toSelf && !fromSelf) {
    kind = 'in';
  } else {
    kind = 'out';
  }

  const tokenDecimal =
    raw.tokenInfo?.tokenDecimal ??
    (raw as { tokenDecimal?: number | string }).tokenDecimal;
  const decimals = Number.parseInt(String(tokenDecimal ?? '0'), 10);
  const decimalsSafe = Number.isFinite(decimals) && decimals >= 0 ? decimals : 0;

  const contractAddress =
    raw.contract_address ?? raw.tokenInfo?.tokenId ?? '';
  const amountAtomic =
    kind === 'approve' && raw.approval_amount
      ? toBigInt(raw.approval_amount).toString()
      : toBigInt(raw.quant ?? '0').toString();
  const counterparty =
    kind === 'approve' ? to : fromSelf ? to : from;
  const blockTimeMs = Number.parseInt(String(raw.block_ts ?? '0'), 10);

  return {
    hash: raw.transaction_id,
    kind,
    contractAddress,
    tokenName: raw.tokenInfo?.tokenName || raw.tokenInfo?.tokenAbbr || '未知代币',
    tokenSymbol: raw.tokenInfo?.tokenAbbr || '?',
    decimals: decimalsSafe,
    amountAtomic,
    amountDisplay: formatAtomic(toBigInt(amountAtomic), decimalsSafe),
    counterparty,
    from,
    to,
    blockTime: Number.isFinite(blockTimeMs)
      ? Math.floor(blockTimeMs / 1000)
      : 0,
    blockHeight: 0,
    isError,
    failure: null,
  };
}

/** 归类一笔 EVM 代币流水；失败交易单独归 failed，不再按方向算 */
export function classifyEvmTokenTx(
  raw: RawEvmTokenTx,
  address: string,
): TokenTx {
  const from = raw.from.toLowerCase();
  const to = raw.to ? raw.to.toLowerCase() : null;
  const isError = raw.isError === '1' || raw.txreceipt_status === '0';
  const fromSelf = from === address;
  const toSelf = to === address;

  let kind: TokenTxKind;
  if (isError) {
    kind = 'failed';
  } else if (raw.methodId?.toLowerCase() === EVM_APPROVE_SELECTOR) {
    kind = 'approve';
  } else if (toSelf && !fromSelf) {
    kind = 'in';
  } else {
    kind = 'out';
  }

  const decimals = Number.parseInt(raw.tokenDecimal, 10);
  const decimalsSafe = Number.isFinite(decimals) && decimals >= 0 ? decimals : 0;
  const amountAtomic = toBigInt(raw.value).toString();
  const counterparty =
    kind === 'approve'
      ? to // 被授权方
      : fromSelf
        ? to
        : from;
  const blockTime = Number.parseInt(raw.timeStamp, 10);
  const blockHeight = Number.parseInt(raw.blockNumber, 10);

  return {
    hash: raw.hash,
    kind,
    contractAddress: raw.contractAddress.toLowerCase(),
    tokenName: raw.tokenName || raw.tokenSymbol || '未知代币',
    tokenSymbol: raw.tokenSymbol || '?',
    decimals: decimalsSafe,
    amountAtomic,
    amountDisplay: formatAtomic(toBigInt(amountAtomic), decimalsSafe),
    counterparty,
    from,
    to,
    blockTime: Number.isFinite(blockTime) ? blockTime : 0,
    blockHeight: Number.isFinite(blockHeight) ? blockHeight : 0,
    isError,
    failure: null,
  };
}

/** 估算单笔代币的美元参考估值；非稳定币返回 null，不编造价格 */
function estimateUsd(balanceAtomic: string, decimals: number, symbol: string): number | null {
  if (!STABLE_SYMBOLS.has(symbol.toUpperCase())) {
    return null;
  }
  const amount = Number(toBigInt(balanceAtomic) / 10n ** BigInt(decimals));
  if (!Number.isFinite(amount) || amount <= 0) {
    return null;
  }
  return Math.round(amount * 100) / 100;
}

/** 汇率有效性：必须是正数有限数，否则人民币估值留空 */
function isValidRate(rate: number | null | undefined): rate is number {
  return typeof rate === 'number' && Number.isFinite(rate) && rate > 0;
}

export interface BuildTokenAssetOptions {
  /** 参考 USD/CNY 汇率；缺省或无效时人民币估值留空 */
  usdCnyRate?: number | null;
  /**
   * 保留地址原始大小写。EVM 地址统一转小写；
   * TRON / SOL / TON 的 base58 地址区分大小写，不能强转小写，必须原样保留。
   */
  keepAddressCase?: boolean;
}

/**
 * 组装单个持仓。人民币估值只在有美元参考估值、且拿到有效汇率时折算；
 * 非稳定币美元估值留空，人民币也一并留空，不用汇率反推。
 */
export function buildTokenAsset(
  raw: RawTokenBalance,
  options: BuildTokenAssetOptions = {},
): TokenAsset {
  const usd = estimateUsd(raw.balanceAtomic, raw.decimals, raw.symbol);
  const cny =
    usd !== null && isValidRate(options.usdCnyRate)
      ? Math.round(usd * options.usdCnyRate * 100) / 100
      : null;
  return {
    contractAddress: options.keepAddressCase
      ? raw.contractAddress
      : raw.contractAddress.toLowerCase(),
    name: raw.name || raw.symbol,
    symbol: raw.symbol,
    decimals: raw.decimals,
    balanceAtomic: toBigInt(raw.balanceAtomic).toString(),
    display: formatAtomic(toBigInt(raw.balanceAtomic), raw.decimals),
    usd,
    cny,
    fiatNote: usd === null ? '代币价格暂未取到，估值仅供参考' : null,
  };
}

/** 按参考估值从高到低；估值都为空时按余额从高到低 */
export function sortTokenAssets(assets: TokenAsset[]): TokenAsset[] {
  return [...assets].sort((a, b) => {
    const usdA = a.usd ?? Number.NEGATIVE_INFINITY;
    const usdB = b.usd ?? Number.NEGATIVE_INFINITY;
    if (usdB !== usdA) {
      return usdB - usdA;
    }
    return toBigInt(b.balanceAtomic) > toBigInt(a.balanceAtomic) ? 1 : -1;
  });
}

/** 空态 / 不可用态文案；两种状态必须区分，不能都显示 0 */
export function emptyFlow(state: TokenFlowState, chainSymbol: string): TokenFlow {
  if (state === 'unavailable') {
    return {
      state,
      emptyText: `代币数据源本次没有取到，暂时无法展示 ${chainSymbol} 地址的代币持仓与流水，稍后刷新再试。`,
      assets: [],
      transactions: [],
    };
  }
  return {
    state,
    emptyText: '这个地址没有代币（没有 ERC-20 / BEP-20 / TRC-20 / SPL 持仓）。',
    assets: [],
    transactions: [],
  };
}
