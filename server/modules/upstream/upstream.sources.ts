import type { UpstreamSourceId } from '@shared/api.interface';

/** 上游基址可由环境变量覆盖，缺省用公开免 key 节点 */
const envBaseUrl = (key: string, fallback: string): string =>
  process.env[key]?.trim() || fallback;

export interface UpstreamSourceDef {
  id: UpstreamSourceId;
  name: string;
  chainName: string;
  baseUrl: string;
}

export const UPSTREAM_SOURCES: Record<UpstreamSourceId, UpstreamSourceDef> = {
  'btc-primary': {
    id: 'btc-primary',
    name: 'BTC Esplora 主（mempool.space）',
    chainName: '比特币',
    baseUrl: envBaseUrl('BTC_PRIMARY_BASE_URL', 'https://mempool.space/api'),
  },
  'btc-backup': {
    id: 'btc-backup',
    name: 'BTC Esplora 备（blockstream.info）',
    chainName: '比特币',
    baseUrl: envBaseUrl('BTC_BACKUP_BASE_URL', 'https://blockstream.info/api'),
  },
  eth: {
    id: 'eth',
    name: 'ETH Routescan',
    chainName: '以太坊',
    baseUrl: envBaseUrl(
      'ETH_BASE_URL',
      'https://api.routescan.io/v2/network/mainnet/evm/1/etherscan/api',
    ),
  },
  bsc: {
    id: 'bsc',
    name: 'BSC Etherscan 兼容接口',
    chainName: '币安链',
    baseUrl: envBaseUrl('BSC_BASE_URL', 'https://api.etherscan.io/v2/api'),
  },
  tron: {
    id: 'tron',
    name: 'TRON TronGrid',
    chainName: '波场',
    baseUrl: envBaseUrl('TRON_BASE_URL', 'https://api.trongrid.io'),
  },
  sol: {
    id: 'sol',
    name: 'SOL publicnode',
    chainName: 'Solana',
    baseUrl: envBaseUrl('SOL_BASE_URL', 'https://solana-rpc.publicnode.com'),
  },
  gram: {
    id: 'gram',
    name: 'GRAM TonCenter',
    chainName: 'Gram',
    baseUrl: envBaseUrl('GRAM_BASE_URL', 'https://toncenter.com/api/v3'),
  },
};

export const UPSTREAM_SOURCE_LIST: UpstreamSourceDef[] = [
  UPSTREAM_SOURCES['btc-primary'],
  UPSTREAM_SOURCES['btc-backup'],
  UPSTREAM_SOURCES.eth,
  UPSTREAM_SOURCES.bsc,
  UPSTREAM_SOURCES.tron,
  UPSTREAM_SOURCES.sol,
  UPSTREAM_SOURCES.gram,
];
