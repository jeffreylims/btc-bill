export interface TronAccount {
  balance?: number | string;
  address?: string;
}

export interface TronAccountResponse {
  data?: TronAccount[];
  success?: boolean;
  error?: string;
  Error?: string;
}

export interface TronContractValue {
  owner_address?: string;
  to_address?: string;
  amount?: number | string;
  contract_address?: string;
  data?: string;
}

export interface TronContract {
  type?: string;
  parameter?: {
    value?: TronContractValue;
  };
}

export interface TronRet {
  contractRet?: string;
  fee?: number | string;
  resMessage?: string;
  result?: boolean;
}

export interface TronTransaction {
  txID?: string;
  blockNumber?: number;
  block_timestamp?: number;
  fee?: number | string;
  energy_fee?: number | string;
  net_fee?: number | string;
  raw_data?: {
    contract?: TronContract[];
  };
  ret?: TronRet[];
}

export interface TronTxListResponse {
  data?: TronTransaction[];
  success?: boolean;
  error?: string;
  Error?: string;
}

export interface TronBlockResponse {
  block_header?: {
    raw_data?: {
      number?: number;
      timestamp?: number;
    };
  };
}

/** TRC-20 持仓：tronscanapi 账户接口返回的单条代币余额（元数据齐全） */
export interface TronTokenBalance {
  tokenId: string;
  tokenName?: string;
  tokenAbbr?: string;
  tokenDecimal?: number | string;
  balance?: string;
}

export interface TronTokenBalanceResponse {
  trc20token_balances?: TronTokenBalance[];
}

/** TRC-20 转账记录里附带的代币元数据 */
export interface TronTokenInfo {
  tokenId: string;
  tokenAbbr?: string;
  tokenName?: string;
  tokenDecimal?: number | string;
}

export interface TronTokenTransfer {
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
  tokenInfo?: TronTokenInfo;
}

export interface TronTokenTransfersResponse {
  total?: number;
  token_transfers?: TronTokenTransfer[];
}
