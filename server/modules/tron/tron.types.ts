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
