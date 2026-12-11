import type {
  ChainAddressBill,
  ChainConfig,
  ChainKey,
} from '@shared/api.interface';

export interface ChainQueryOptions {
  bypassCache?: boolean;
  /** 1.2.x.x 形式的掩码 IP，用于查询记录 */
  ipMasked?: string;
}

export interface ChainAdapter {
  readonly key: ChainKey;
  readonly config: ChainConfig;
  getAddressBill(
    rawAddress: string,
    options?: ChainQueryOptions,
  ): Promise<ChainAddressBill>;
}
