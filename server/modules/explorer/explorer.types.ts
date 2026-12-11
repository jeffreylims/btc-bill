/** Esplora HTTP API 原始响应类型（只声明浏览器用到的字段） */

export interface EsploraPrevout {
  scriptpubkey_address?: string;
  scriptpubkey_type?: string;
  value?: number;
}

export interface EsploraVin {
  txid?: string;
  vout?: number;
  is_coinbase?: boolean;
  sequence?: number;
  prevout?: EsploraPrevout | null;
}

export interface EsploraVout {
  scriptpubkey_address?: string;
  scriptpubkey_type?: string;
  scriptpubkey?: string;
  value?: number;
}

export interface EsploraTxStatus {
  confirmed: boolean;
  block_height?: number;
  block_time?: number;
}

export interface EsploraTxRaw {
  txid: string;
  version?: number;
  locktime?: number;
  vin: EsploraVin[];
  vout: EsploraVout[];
  size: number;
  weight: number;
  fee?: number;
  status: EsploraTxStatus;
}

export interface EsploraBlockRaw {
  id: string;
  height: number;
  version?: number;
  timestamp: number;
  tx_count: number;
  size: number;
  weight?: number;
  merkle_root?: string;
  previousblockhash?: string;
  mediantime?: number;
  nonce?: number;
  bits?: number;
  difficulty?: number;
}

export interface EsploraAddressStats {
  funded_txo_sum: number;
  spent_txo_sum: number;
  tx_count: number;
  funded_txo_count?: number;
  spent_txo_count?: number;
}

export interface EsploraAddressInfo {
  address?: string;
  chain_stats: EsploraAddressStats;
  mempool_stats: EsploraAddressStats;
}

export interface EsploraMempoolInfo {
  count: number;
  vsize: number;
  total_fee: number;
  fee_histogram: number[][];
}

export interface EsploraRecommendedFees {
  fastestFee: number;
  halfHourFee: number;
  hourFee: number;
  economyFee?: number;
  minimumFee?: number;
}

export type ExplorerUpstreamErrorKind =
  | 'not_found'
  | 'bad_request'
  | 'unavailable';
