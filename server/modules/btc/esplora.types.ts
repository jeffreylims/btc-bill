import type { BtcDataSource } from '@shared/api.interface';

export interface EsploraSource {
  name: BtcDataSource;
  baseUrl: string;
}

export const ESPLORA_SOURCES: EsploraSource[] = [
  { name: 'mempool.space', baseUrl: 'https://mempool.space/api' },
  { name: 'blockstream.info', baseUrl: 'https://blockstream.info/api' },
];

export interface EsploraAddressStats {
  funded_txo_sum: number;
  spent_txo_sum: number;
  tx_count: number;
  funded_txo_count?: number;
  spent_txo_count?: number;
}

export interface EsploraAddressInfo {
  chain_stats: EsploraAddressStats;
  mempool_stats: EsploraAddressStats;
}

export interface EsploraPrevout {
  scriptpubkey_address?: string;
  value?: number;
}

export interface EsploraVin {
  prevout?: EsploraPrevout | null;
  is_coinbase?: boolean;
  /** 4 字节 sequence；低于 0xfffffffe 表示该输入发出 RBF 信号 */
  sequence?: number;
}

export interface EsploraVout {
  scriptpubkey_address?: string;
  value?: number;
}

export interface EsploraTxStatus {
  confirmed: boolean;
  block_height?: number;
  block_time?: number;
}

export interface EsploraTx {
  txid: string;
  vin: EsploraVin[];
  vout: EsploraVout[];
  fee?: number;
  status: EsploraTxStatus;
}
