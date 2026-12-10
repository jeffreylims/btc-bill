import type {
  ChainAddressBill,
  ChainConfig,
  ChainKey,
} from '@shared/api.interface';

export interface ChainQueryOptions {
  bypassCache?: boolean;
}

export interface ChainAdapter {
  readonly key: ChainKey;
  readonly config: ChainConfig;
  getAddressBill(
    rawAddress: string,
    options?: ChainQueryOptions,
  ): Promise<ChainAddressBill>;
}
