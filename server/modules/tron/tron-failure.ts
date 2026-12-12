import type { TokenTx, ViewFailure } from '@shared/api.interface';
import { formatAtomic, toBigInt } from '@server/modules/bill-view/view.shared';

import type { TronTxDetail } from './tron.types';

/**
 * TRON TRC-20 失败交易根因解码。
 *
 * 真相来源是 transaction-info 接口：contractRet / revert / resMessage /
 * trigger_info.parameter / contractData.data。取不到详情时明确标 unavailable，
 * 不再退回方法名推测；三态（onchain / unavailable）与主币口径一致。
 */

/** 解析 hex 编码的失败原文（resMessage 可能是不带 0x 的 hex）；解不出返回 null */
export function decodeTronMessage(raw?: string | null): string | null {
  if (!raw) return null;
  const hex = raw.toLowerCase().startsWith('0x') ? raw.slice(2) : raw.toLowerCase();
  if (!hex || hex.length % 2 !== 0 || !/^[0-9a-f]+$/.test(hex)) return null;
  const text = Buffer.from(hex, 'hex').toString('utf8');
  if (!text || text.includes('\uFFFD')) return null;
  const cleaned = text
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '')
    .trim();
  return cleaned || null;
}

interface FailureInput {
  tx: TokenTx;
  /** transaction-info 详情；取不到为 null */
  detail: TronTxDetail | null;
}

/** 选择器补 0x 前缀（tronscanapi 返回的 methodId 常不带前缀）；无法识别原样返回 */
function normalizeSelector(id: string | null): string | null {
  if (!id) return null;
  const lower = id.toLowerCase();
  if (/^0x[0-9a-f]{8}$/.test(lower)) return lower;
  if (/^[0-9a-f]{8}$/.test(lower)) return `0x${lower}`;
  return id;
}

/** 汇总方法名：优先 trigger_info.method，其次按 methodId 映射 */
function methodName(detail: TronTxDetail, methodId: string | null): string {
  const trigger = detail.trigger_info?.method?.trim();
  if (trigger) return trigger;
  switch (normalizeSelector(methodId)) {
    case '0xa9059cbb':
      return 'transfer(address,uint256)';
    case '0x23b872dd':
      return 'transferFrom(address,address,uint256)';
    case '0x095ea7b3':
      return 'approve(address,uint256)';
    default:
      return normalizeSelector(methodId) ?? '接口不提供';
  }
}

/** 组装单笔代币失败的三行人话；参数优先用已解码的 trigger_info.parameter */
export function buildTronTokenFailure({ tx, detail }: FailureInput): ViewFailure {
  const trigger = detail?.trigger_info?.parameter;
  const valueAtomic =
    trigger?._value && /^\d+$/.test(trigger._value)
      ? toBigInt(trigger._value).toString()
      : tx.amountAtomic;
  const decimals = tx.decimals;
  const display = formatAtomic(toBigInt(valueAtomic), decimals);
  const to = trigger?._to || tx.counterparty || tx.to || null;
  const toText = to ?? '接口不提供';
  const selector = normalizeSelector(detail?.trigger_info?.methodId ?? null);
  const method = methodName(detail ?? {}, selector);
  const calldata = detail?.contractData?.data ?? null;

  // 详情取不到：三态标 unavailable，不编原因
  if (!detail) {
    return {
      source: 'unavailable',
      category: null,
      title: '这笔代币转账失败了（链上结果未取到）',
      reason: `想转 ${display} ${tx.tokenSymbol} 给 ${toText}，但链上失败原因本次没有取到。`,
      why: '节点或索引服务没有返回可解码的执行结果，暂时无法判断合约拒绝的具体原因。',
      action: '稍后刷新再试；在区块浏览器打开这笔交易查看合约日志，仍失败联系代币发行方确认地址状态。',
      evidence: [`方法 ${method}`, `交易哈希 ${tx.hash}`],
    };
  }

  const contractRet = (detail.contractRet ?? '').toUpperCase();
  const message = decodeTronMessage(detail.resMessage);
  const evidence = [
    `方法 ${method}`,
    `选择器 ${selector ?? '接口不提供'}`,
    `执行状态 ${detail.contractRet ?? '接口不提供'}`,
    `参数：${display} ${tx.tokenSymbol} → ${toText}`,
  ];
  if (calldata) evidence.push(`原始调用 ${calldata}`);

  // 1) 能量不足：合约执行被能量耗尽中止
  if (contractRet === 'OUT_OF_ENERGY') {
    return {
      source: 'onchain',
      category: 'out-of-energy',
      title: '能量不足，交易被中止',
      reason: `你想转 ${display} ${tx.tokenSymbol} 给 ${toText}，这笔失败了：能量（Energy）不够，合约执行中途被中止。`,
      why: '地址持有的能量不足，调用合约时能量被耗尽，交易没能走完，代币没有转出。',
      action: '先冻结 / 质押一点 TRX 兑换能量，或调高这笔交易的 feeLimit，再重新发送。',
      evidence,
    };
  }

  // 2) REVERT + 链上带原文：直接翻 resMessage
  if (contractRet === 'REVERT' && message) {
    return {
      source: 'onchain',
      category: 'revert-message',
      title: '合约拒绝了这笔转账',
      reason: `你想转 ${display} ${tx.tokenSymbol} 给 ${toText}，这笔失败了。合约返回：${message}`,
      why: '合约按自身规则拒绝了这次转账，并留下了上面的回退说明（常见于余额不足、地址受限、参数不合法）。',
      action: '按返回说明核对余额、收款地址和金额；若提示地址受限或合约暂停，联系代币发行方确认状态。',
      evidence,
    };
  }

  // 3) REVERT 但链上没给原因：按方法名推测，明确标注链上未给原因
  return {
    source: 'onchain',
    category: 'unknown',
    title: '转账被拒绝，链上未给原因',
    reason: `你想转 ${display} ${tx.tokenSymbol} 给 ${toText}，这笔失败了；链上没有留下可解码的回退原因。`,
    why: '节点和合约没返回具体错误说明，只能按调用方法判断，可能是余额不足、地址被限制或参数不合法。',
    action: '核对收款地址和金额不为 0；在区块浏览器查看合约日志，仍失败联系代币发行方确认地址状态。',
    evidence,
  };
}
