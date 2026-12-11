import type {
  AccountTxItem,
  BtcTxItem,
  ChainAddressBill,
  EthTxItem,
} from '@shared/api.interface';

import type {
  VerdictInput,
  VerdictTransactionInput,
} from './verdict.rules';

const fromBtcTx = (tx: BtcTxItem): VerdictTransactionInput => ({
  direction: tx.direction,
  inflowAtomic: tx.inflowSat,
  outflowAtomic: tx.outflowSat,
  blockTime: tx.blockTime,
  isSpecial: tx.isCoinbase,
});

const fromEthTx = (tx: EthTxItem): VerdictTransactionInput => ({
  direction: tx.direction,
  inflowAtomic: tx.inflowWei,
  outflowAtomic: tx.outflowWei,
  blockTime: tx.blockTime,
  isSpecial: tx.isSpecialInflow,
});

const fromAccountTx = (tx: AccountTxItem): VerdictTransactionInput => ({
  direction: tx.direction,
  inflowAtomic: tx.inflowAtomic,
  outflowAtomic: tx.outflowAtomic,
  blockTime: tx.blockTime,
});

export function toVerdictInput(
  bill: ChainAddressBill,
): VerdictInput | null {
  if (bill.chain === 'btc') {
    if (
      !Array.isArray(bill.confirmedTxs) ||
      !Array.isArray(bill.pendingTxs)
    ) {
      return null;
    }
    return {
      transactions: [
        ...bill.confirmedTxs.map(fromBtcTx),
        ...bill.pendingTxs.map(fromBtcTx),
      ],
      pendingCount: bill.pendingTxs.length,
      pendingKnown: true,
      balanceAtomic: bill.balanceSat,
      symbol: 'BTC',
      decimals: 8,
    };
  }

  if (bill.chain === 'eth' || bill.chain === 'bsc') {
    if (!Array.isArray(bill.confirmedTxs)) {
      return null;
    }
    return {
      transactions: bill.confirmedTxs.map(fromEthTx),
      pendingCount: 0,
      pendingKnown: false,
      balanceAtomic: bill.balanceWei,
      symbol: bill.chain === 'bsc' ? 'BNB' : 'ETH',
      decimals: 18,
    };
  }

  if (
    bill.chain === 'tron' ||
    bill.chain === 'sol' ||
    bill.chain === 'gram'
  ) {
    if (!Array.isArray(bill.confirmedTxs)) {
      return null;
    }
    const nativeTxs = bill.confirmedTxs.filter(
      (tx: AccountTxItem): boolean => tx.isContractTransfer !== true,
    );
    if (nativeTxs.length === 0 && bill.confirmedTxs.length > 0) {
      return null;
    }
    return {
      transactions: nativeTxs.map(fromAccountTx),
      pendingCount: 0,
      pendingKnown: false,
      balanceAtomic: bill.balanceAtomic,
      symbol: bill.symbol,
      decimals: bill.decimals,
    };
  }

  return null;
}
