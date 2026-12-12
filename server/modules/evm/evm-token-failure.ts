import type { TokenTx, ViewFailure } from '@shared/api.interface';
import { formatAtomic, toBigInt } from '@server/modules/bill-view/view.shared';

import type { ReplayResult, ReplayTxDetail } from './evm-replay.client';
import type { DecodedTokenCall } from './token-call-decode';

/**
 * EVM 代币失败交易根因组装。
 *
 * 真相优先级：链上重放 revert（onchain）> 交易输入解码 + 最新可见余额对比；
 * 交易详情或重放取不到时明确标 unavailable，不编原因。三态与主币口径一致。
 */

interface EvmTokenFailureInput {
  tx: TokenTx;
  call: DecodedTokenCall;
  /** 交易详情（calldata / from / to / gas）；取不到为 null */
  detail: ReplayTxDetail | null;
  /** 链上重放结果；未重放为 null */
  replay: ReplayResult | null;
  /** 最新可见余额原子值；null 表示余额未取到 */
  balanceAtomic: string | null;
}

/** 组装单笔 EVM 代币失败的三行人话 */
export function buildEvmTokenFailure(input: EvmTokenFailureInput): ViewFailure {
  const { tx, call, detail, replay, balanceAtomic } = input;

  const valueAtomic =
    toBigInt(call.valueAtomic) > 0n ? call.valueAtomic : tx.amountAtomic;
  const decimals = tx.decimals;
  const display = formatAtomic(toBigInt(valueAtomic), decimals);
  const to = call.to ?? tx.counterparty ?? tx.to ?? null;
  const toText = to ?? '接口不提供';

  const balanceKnown = balanceAtomic !== null;
  const balanceDisplay = balanceKnown
    ? formatAtomic(toBigInt(balanceAtomic as string), decimals)
    : null;
  const insufficientBalance =
    balanceKnown &&
    toBigInt(valueAtomic) > toBigInt(balanceAtomic as string);

  const reverted = replay?.status === 'reverted' ? replay.decoded : null;
  const detailMissing = detail === null;

  const evidence: string[] = [
    `方法 ${call.methodName}`,
    `选择器 ${call.methodId ?? '接口不提供'}`,
    `参数：${display} ${tx.tokenSymbol} → ${toText}`,
  ];
  if (balanceKnown) {
    evidence.push(`当前可见余额 ${balanceDisplay} ${tx.tokenSymbol}`);
  } else {
    evidence.push('余额未取到，按输入判断');
  }

  // 交易详情 / 链上结果都取不到：三态标 unavailable
  if (detailMissing || !replay || replay.status === 'unavailable' || replay.status === 'not-reproduced') {
    const reasonBase = `你要转 ${display} ${tx.tokenSymbol} 给 ${toText}，这笔失败了。`;
    return {
      source: 'unavailable',
      category: insufficientBalance ? 'insufficient-balance' : null,
      title: insufficientBalance
        ? '余额可能不足，链上结果未取到'
        : '这笔代币转账失败了（链上结果未取到）',
      reason: insufficientBalance
        ? `${reasonBase}当前可见余额只有 ${balanceDisplay} ${tx.tokenSymbol}，余额不够转出；链上失败原因本次没有取到，以上按交易输入与当前余额判断。`
        : `${reasonBase}链上失败原因本次没有取到，按交易输入判断。`,
      why: insufficientBalance
        ? '钱包里该代币余额少于要转出的数量，或余额被合约冻结、地址被限制。'
        : '节点和合约没有返回可解码的执行结果，暂时无法判断拒绝的具体原因。',
      action: insufficientBalance
        ? '先核对代币余额够不够；换一笔小额试转，仍失败联系代币发行方确认地址状态。'
        : '稍后刷新再试；在区块浏览器打开这笔交易查看 Internal Txns 和 Logs。',
      evidence,
    };
  }

  // 链上重放取到 revert：用解码结果，余额不足优先归类
  const category = insufficientBalance
    ? 'insufficient-balance'
    : reverted.category;
  const reasonBase = `你要转 ${display} ${tx.tokenSymbol} 给 ${toText}，这笔失败了。`;
  const reason = insufficientBalance
    ? `${reasonBase}当前可见余额只有 ${balanceDisplay} ${tx.tokenSymbol}，余额不够转出。`
    : `${reasonBase}${reverted.what}`;

  evidence.push(`链上错误 ${reverted.rawMessage ?? call.methodId ?? '接口不提供'}`);

  return {
    source: 'onchain',
    category,
    title: '这笔代币转账被拒绝（链上重放）',
    reason,
    why: insufficientBalance
      ? '钱包里该代币余额少于要转出的数量，或余额被合约冻结、地址被限制。'
      : reverted.why,
    action: insufficientBalance
      ? '先核对代币余额够不够；换一笔小额试转，仍失败联系代币发行方确认地址状态。'
      : reverted.action,
    evidence,
  };
}
