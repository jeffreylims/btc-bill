export interface SolanaRpcError {
  code?: number;
  message?: string;
  data?: unknown;
}

export interface SolanaRpcResponse<T> {
  jsonrpc?: string;
  id?: number;
  result?: T;
  error?: SolanaRpcError;
}

export interface SolanaAccountKey {
  pubkey?: string;
  signer?: boolean;
  writable?: boolean;
}

export interface SolanaParsedInstruction {
  program?: string;
  programId?: string;
  parsed?: {
    type?: string;
    info?: Record<string, unknown>;
  };
}

export interface SolanaTransactionMeta {
  err?: unknown;
  fee?: number;
  preBalances?: number[];
  postBalances?: number[];
  logMessages?: string[] | null;
}

export interface SolanaTransactionResult {
  slot?: number;
  blockTime?: number | null;
  meta?: SolanaTransactionMeta | null;
  transaction?: {
    signatures?: string[];
    message?: {
      accountKeys?: SolanaAccountKey[];
      instructions?: SolanaParsedInstruction[];
    };
  };
}

export interface SolanaSignatureInfo {
  signature?: string;
  slot?: number;
  err?: unknown;
  blockTime?: number | null;
}

export interface SolanaBalanceResult {
  context?: {
    slot?: number;
  };
  value?: number;
}
