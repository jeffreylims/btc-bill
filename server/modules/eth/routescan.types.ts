export interface RoutescanResponse<T> {
  status?: string;
  message?: string;
  result: T;
}

export interface RoutescanProxyResponse {
  jsonrpc?: string;
  id?: number;
  result?: string;
  error?: {
    code: number;
    message: string;
  };
}

export interface RoutescanTx {
  blockNumber: string;
  timeStamp: string;
  hash: string;
  nonce: string;
  from: string;
  to: string;
  value: string;
  gas: string;
  gasPrice: string;
  isError: string;
  txreceipt_status: string;
  gasUsed: string;
  methodId: string;
  functionName: string;
  input?: string;
  contractAddress: string;
}

/** account/tokentx 返回的单笔代币转账记录 */
export interface RoutescanTokenTx {
  blockNumber: string;
  timeStamp: string;
  hash: string;
  from: string;
  to: string | null;
  contractAddress: string;
  tokenName: string;
  tokenSymbol: string;
  tokenDecimal: string;
  value: string;
  methodId?: string | null;
  isError?: string;
  txreceipt_status?: string;
}
