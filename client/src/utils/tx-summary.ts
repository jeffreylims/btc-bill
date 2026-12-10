import type {
  BtcAddressType,
  BtcFeeBearer,
  BtcTxInputAddress,
  BtcTxItem,
} from '@shared/api.interface';
import {
  BTC_ADDRESS_TYPE_SHORT_LABELS,
  BTC_DIRECTION_LABELS,
} from '@shared/api.interface';

import { formatBtc, formatSignedBtc } from './btc';

export interface InputTypeGroup {
  type: BtcAddressType;
  count: number;
  valueSat: number;
  hasSelf: boolean;
}

export interface TxMoneyBreakdown {
  /** 这次交易实际进入本地址的金额 */
  receivedSat: number;
  /** 这次交易实际从本地址扣掉的金额，含手续费 */
  debitSat: number;
  /** 转给其他地址的金额，不含手续费和找零 */
  sentToOthersSat: number;
  /** 转回本地址的找零 */
  changeSat: number;
  feeSat: number;
  netSat: number;
}

export function groupInputTypes(
  inputs: BtcTxInputAddress[],
): InputTypeGroup[] {
  const grouped = new Map<BtcAddressType, InputTypeGroup>();

  for (const input of inputs) {
    const existing = grouped.get(input.type);
    if (existing) {
      existing.count += 1;
      existing.valueSat += input.valueSat;
      existing.hasSelf = existing.hasSelf || input.isSelf;
    } else {
      grouped.set(input.type, {
        type: input.type,
        count: 1,
        valueSat: input.valueSat,
        hasSelf: input.isSelf,
      });
    }
  }

  return Array.from(grouped.values()).sort(
    (a: InputTypeGroup, b: InputTypeGroup) => {
      if (a.hasSelf !== b.hasSelf) {
        return a.hasSelf ? -1 : 1;
      }
      return b.valueSat - a.valueSat;
    },
  );
}

export function describeInputTypes(inputs: BtcTxInputAddress[]): string {
  if (inputs.length === 0) {
    return '—';
  }
  return groupInputTypes(inputs)
    .map((group: InputTypeGroup) => {
      const countText = group.count > 1 ? `×${group.count}` : '';
      const selfText = group.hasSelf ? '（本地址）' : '';
      return `${BTC_ADDRESS_TYPE_SHORT_LABELS[group.type]}${countText}${selfText}`;
    })
    .join('、');
}

export function getTxBreakdown(tx: BtcTxItem): TxMoneyBreakdown {
  const changeSat = tx.direction === 'self' ? tx.inflowSat : 0;
  const receivedSat = tx.direction === 'in' ? tx.inflowSat : changeSat;
  const debitSat =
    tx.direction === 'in' ? 0 : Math.max(0, tx.outflowSat - changeSat);
  const sentToOthersSat = Math.max(0, debitSat - tx.feeSat);

  return {
    receivedSat,
    debitSat,
    sentToOthersSat,
    changeSat,
    feeSat: tx.feeSat,
    netSat: tx.netSat,
  };
}

export function formatTxAmount(tx: BtcTxItem): string {
  if (tx.direction === 'in') {
    return `+${formatBtc(tx.inflowSat)}`;
  }
  if (tx.direction === 'out') {
    return `-${formatBtc(tx.outflowSat)}`;
  }
  return formatSignedBtc(tx.netSat);
}

export function txAmountLabel(tx: BtcTxItem, confirmed = true): string {
  const prefix = confirmed ? '' : '预计';
  if (tx.isCoinbase) {
    return `${prefix}系统奖励`;
  }
  if (tx.direction === 'in') {
    return `${prefix}到账`;
  }
  if (tx.direction === 'out') {
    return `${prefix}${confirmed ? '实际' : ''}扣款`;
  }
  return `${prefix}净变化`;
}

export function txAmountClass(direction: BtcTxItem['direction']): string {
  if (direction === 'in') {
    return 'text-status-income';
  }
  if (direction === 'out') {
    return 'text-status-expense';
  }
  return 'text-status-self';
}

export function confirmationText(confirmations: number): string {
  return confirmations > 0
    ? `已确认 ${confirmations} 次`
    : '还没确认，正在等矿工打包';
}

export function feeBearerText(bearer: BtcFeeBearer): string {
  if (bearer === 'none') {
    return '系统奖励，不涉及转账手续费';
  }
  return bearer === 'counterparty'
    ? '对方承担，本地址不扣费'
    : '本地址支付';
}

export function feeOwnerText(tx: BtcTxItem): string {
  return tx.isCoinbase
    ? '系统奖励，不涉及转账手续费'
    : feeBearerText(tx.feeBearer);
}

export function txDirectionLabel(tx: BtcTxItem): string {
  return tx.isCoinbase ? '系统奖励' : BTC_DIRECTION_LABELS[tx.direction];
}

export function describeTx(tx: BtcTxItem, includeStatus = true): string {
  const status = confirmationText(tx.confirmations);
  const rbfNote = tx.rbfSignaled
    ? '；这笔交易带 RBF 标记，确认前可能被另一笔更高手续费的交易替换'
    : '';
  const ending = `${rbfNote}${includeStatus ? `；${status}` : ''}。`;
  const money = getTxBreakdown(tx);

  if (tx.isCoinbase) {
    return `这是区块出块奖励：系统新发行 ${formatBtc(
      tx.inflowSat,
    )} BTC 发给矿工，不是有人转给你，不计作转账收入${ending}`;
  }

  if (tx.direction === 'in') {
    const feeText =
      money.feeSat > 0
        ? `整笔交易手续费 ${formatBtc(money.feeSat)} BTC 由付款方承担，本地址不扣费`
        : '这笔交易没有单独记录链上手续费';
    return `收到 ${formatBtc(money.receivedSat)} BTC，${feeText}${ending}`;
  }

  if (tx.direction === 'out') {
    if (money.sentToOthersSat > 0) {
      return `实际从本地址扣掉 ${formatBtc(
        money.debitSat,
      )} BTC，其中转给对方 ${formatBtc(
        money.sentToOthersSat,
      )} BTC、手续费 ${formatBtc(money.feeSat)} BTC${ending}`;
    }
    return `实际从本地址扣掉 ${formatBtc(
      money.debitSat,
    )} BTC，全部是手续费${ending}`;
  }

  if (money.sentToOthersSat > 0) {
    return `实际从本地址花掉 ${formatBtc(
      money.debitSat,
    )} BTC（转给对方 ${formatBtc(
      money.sentToOthersSat,
    )} + 手续费 ${formatBtc(money.feeSat)} BTC），另有 ${formatBtc(
      money.changeSat,
    )} BTC 找零转回${ending}`;
  }

  return `自己转给自己，实际只花掉手续费 ${formatBtc(
    money.feeSat,
  )} BTC，${formatBtc(money.changeSat)} BTC 找零转回${ending}`;
}
