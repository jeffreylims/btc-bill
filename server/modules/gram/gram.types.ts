export interface GramMessage {
  hash?: string;
  source?: string | null;
  destination?: string | null;
  value?: string | number | null;
  opcode?: string | null;
  decoded_opcode?: string | null;
  bounce?: boolean;
  bounced?: boolean;
}

export interface GramComputePhase {
  success?: boolean;
  exit_code?: number;
  skipped?: boolean;
}

export interface GramTransactionDescription {
  aborted?: boolean;
  destroyed?: boolean;
  compute_ph?: GramComputePhase;
}

export interface GramTransaction {
  account?: string;
  hash?: string;
  lt?: string | number;
  now?: number;
  mc_block_seqno?: number;
  total_fees?: string | number;
  description?: GramTransactionDescription;
  in_msg?: GramMessage | null;
  out_msgs?: GramMessage[] | null;
}

export interface GramTransactionsResponse {
  transactions?: GramTransaction[];
}

export interface GramAccountState {
  address?: string;
  balance?: string | number;
  status?: string;
  last_transaction_hash?: string;
}

export interface GramAccountStatesResponse {
  accounts?: GramAccountState[];
}

export interface GramMasterchainInfoResponse {
  last?: {
    seqno?: number;
  };
}
