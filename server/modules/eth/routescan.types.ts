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
