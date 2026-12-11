import type { ChainConfig } from '@shared/api.interface';

/** 上游基址可由环境变量覆盖，缺省用公开免 key 节点 */
const envBaseUrl = (key: string, fallback: string): string =>
  process.env[key]?.trim() || fallback;

const ROUTESCAN_ETH_URL = envBaseUrl(
  'ETH_BASE_URL',
  'https://api.routescan.io/v2/network/mainnet/evm/1/etherscan/api',
);

export const BTC_CHAIN_CONFIG: ChainConfig = {
  key: 'btc',
  name: '比特币',
  symbol: 'BTC',
  fullName: 'Bitcoin',
  addressLabel: 'BTC 地址',
  addressFormat: '1 / 3 / bc1 开头',
  addressHints: [
    { prefix: '1', label: '开头 · 老格式' },
    { prefix: '3', label: '开头 · 兼容格式' },
    { prefix: 'bc1', label: '开头 · 新格式' },
  ],
  placeholder: '粘贴 1 / 3 / bc1 开头的地址',
  unavailableMessage: '',
  eyebrow: 'BTC 主网 · 帮你看懂一笔转账',
  intro:
    '输入一个 BTC 地址，先告诉你最近一笔成没成功，再把这段时间收了多少、花了多少、每笔手续费扣了多少拆开写清楚。',
  scopeNotes: [
    '通常只能看到最近最多 50 笔已确认交易和 50 笔待打包交易，不是这个地址的完整历史。',
    '只统计 BTC 转账，不含铭文、BRC-20、Runes 等代币；只列链上已经发生的事实，不做身份定性，也不构成投资建议。',
  ],
  available: true,
  submitLabel: '查看账单',
  exampleAddress: 'bc1qzmtn0q92ayejt2hpffvlktcpmyy7vvsd06sefu',
  autoDetectPrefixes: ['1', '3', 'bc1'],
  billPathTemplate: '/bill/:address',
  dataSourceName: 'mempool.space / blockstream.info',
  dataSourceUrl: envBaseUrl('BTC_PRIMARY_BASE_URL', 'https://mempool.space/api'),
  explorerTxUrlTemplate: 'https://mempool.space/tx/{hash}',
};

export const ETH_CHAIN_CONFIG: ChainConfig = {
  key: 'eth',
  name: '以太坊',
  symbol: 'ETH',
  fullName: 'Ethereum',
  addressLabel: 'ETH 地址',
  addressFormat: '0x 开头、42 位十六进制地址',
  addressHints: [{ prefix: '0x', label: '开头 · 42 位' }],
  placeholder: '粘贴 0x 开头的 42 位地址',
  unavailableMessage: '',
  eyebrow: 'ETH 主网 · 把转账记录读成账单',
  intro:
    '输入一个 ETH 地址，先看余额和最近一笔交易成没成功，再把本批到账、扣款和每笔 gas 费拆开写清楚。',
  scopeNotes: [
    '公开接口通常只返回最近 50 笔普通交易，不是这个地址的完整历史；待打包交易暂不展示。',
    '只统计 ETH 原生转账和 gas 费，不含 ERC-20、NFT、内部交易；失败交易会标出，不计入收付。',
    '只列链上已经发生的事实，不做身份定性，也不构成投资建议。',
  ],
  available: true,
  submitLabel: '查看账单',
  exampleAddress: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045',
  autoDetectPrefixes: ['0x'],
  billPathTemplate: '/bill/eth/:address',
  dataSourceName: 'Routescan',
  dataSourceUrl: ROUTESCAN_ETH_URL,
  explorerTxUrlTemplate: 'https://etherscan.io/tx/{hash}',
};

export const BSC_CHAIN_CONFIG: ChainConfig = {
  key: 'bsc',
  name: '币安链',
  symbol: 'BNB',
  fullName: 'BNB Smart Chain',
  addressLabel: 'BSC 地址',
  addressFormat: '0x 开头的 42 位十六进制地址（与以太坊格式相同）',
  addressHints: [{ prefix: '0x', label: '开头 · 42 位' }],
  placeholder: '粘贴 0x 开头的 42 位 BSC 地址',
  unavailableMessage: '',
  eyebrow: 'BSC 主网 · 把转账记录读成账单',
  intro:
    '输入一个 BSC 地址，先看余额和最近一笔交易成没成功，再把本批到账、扣款和每笔 gas 费拆开写清楚。',
  scopeNotes: [
    '公开接口通常只返回最近 50 笔普通 BNB 转账，不是这个地址的完整历史；待打包交易暂不展示。',
    '只统计 BNB 原生转账和 gas 费，不含 BEP-20 代币、NFT、内部交易；失败交易会标出，不计入收付。',
    '只列链上已经发生的事实，不做身份定性，也不构成投资建议。',
  ],
  available: true,
  submitLabel: '查看账单',
  exampleAddress: '0x8894e0a0c962cb723c1976a4421c95949be2d4e3',
  autoDetectPrefixes: ['0x'],
  billPathTemplate: '/bill/bsc/:address',
  dataSourceName: 'Etherscan 兼容索引（BSC）',
  dataSourceUrl: envBaseUrl(
    'BSC_BASE_URL',
    'https://api.etherscan.io/v2/api',
  ),
  explorerTxUrlTemplate: 'https://bscscan.com/tx/{hash}',
};

export const TRON_CHAIN_CONFIG: ChainConfig = {
  key: 'tron',
  name: '波场',
  symbol: 'TRON',
  fullName: 'TRON',
  addressLabel: 'TRON 地址',
  addressFormat: 'T 开头、34 位 base58 地址',
  addressHints: [{ prefix: 'T', label: '开头 · 34 位' }],
  placeholder: '粘贴 T 开头的 TRON 地址',
  unavailableMessage: '',
  eyebrow: 'TRON 主网 · 把转账记录读成账单',
  intro:
    '输入一个 TRON 地址，先看余额和最近一笔交易成没成功，再把本批到账、扣款和每笔手续费拆开写清楚。',
  scopeNotes: [
    '公开接口通常只返回最近 50 笔已确认交易，不是这个地址的完整历史；待打包交易暂不展示。',
    '只统计 TRX 原生转账和手续费，不含 TRC-20 代币、合约内部转账和代币余额；合约/代币转账会在明细里标注，本版不纳入金额。',
    '只列链上已经发生的事实，不做身份定性，也不构成投资建议。',
  ],
  available: true,
  submitLabel: '查看账单',
  exampleAddress: 'TV6MuMXfmLbBqPZvBHdwFsDnQeVfnmiuSi',
  autoDetectPrefixes: ['T'],
  billPathTemplate: '/bill/tron/:address',
  dataSourceName: 'TronGrid',
  dataSourceUrl: envBaseUrl('TRON_BASE_URL', 'https://api.trongrid.io'),
  explorerTxUrlTemplate: 'https://tronscan.org/#/transaction/{hash}',
};

export const SOLANA_CHAIN_CONFIG: ChainConfig = {
  key: 'sol',
  name: 'Solana',
  symbol: 'SOL',
  fullName: 'Solana',
  addressLabel: 'Solana 地址',
  addressFormat: '32 字节 base58 公钥',
  addressHints: [],
  placeholder: '粘贴 Solana base58 公钥',
  unavailableMessage: '',
  eyebrow: 'Solana 主网 · 把转账记录读成账单',
  intro:
    '输入一个 Solana 地址，先看余额和最近一笔交易成没成功，再把本批到账、扣款和每笔费用拆开写清楚。',
  scopeNotes: [
    '公开接口通常只返回最近 50 笔已确认交易，不是这个地址的完整历史；待打包交易暂不展示。',
    '只统计 SOL 原生转账和费用，不含 SPL 代币、合约内部转账和代币余额；合约/代币转账会在明细里标注，本版不纳入金额。',
    '只列链上已经发生的事实，不做身份定性，也不构成投资建议。',
  ],
  available: true,
  submitLabel: '查看账单',
  exampleAddress: '4zvwRjXUKGfvwnParsHAS3HuSVzV5cA4McphgmoCtajS',
  autoDetectPrefixes: [],
  billPathTemplate: '/bill/sol/:address',
  dataSourceName: 'Solana 公共 RPC',
  dataSourceUrl: envBaseUrl(
      'SOL_BASE_URL',
      'https://solana-rpc.publicnode.com',
    ),
  explorerTxUrlTemplate: 'https://solscan.io/tx/{hash}',
};

export const GRAM_CHAIN_CONFIG: ChainConfig = {
  key: 'gram',
  name: 'GRAM',
  symbol: 'GRAM',
  fullName: 'Gram (TON)',
  addressLabel: 'GRAM 地址',
  addressFormat: 'EQ / UQ 开头的 48 位地址，或 0: 开头的原始地址',
  addressHints: [
    { prefix: 'EQ', label: '开头 · 可接收转账' },
    { prefix: 'UQ', label: '开头 · 不可接收转账' },
  ],
  placeholder: '粘贴 EQ / UQ 开头的 GRAM 地址',
  unavailableMessage: '',
  eyebrow: 'GRAM 主网 · 把转账记录读成账单',
  intro:
    '输入一个 GRAM 地址，先看余额和最近一笔交易成没成功，再把本批到账、扣款和每笔费用拆开写清楚。',
  scopeNotes: [
    '公开接口通常只返回最近 50 笔已解析交易，不是这个地址的完整历史；本版不轮询待打包消息。',
    '只统计 GRAM 原生转账和网络费用，不含 Jetton 代币、NFT 与合约内部消息；合约/代币消息会在明细里标注，本版不纳入金额。',
    '只列链上已经发生的事实，不做身份定性，也不构成投资建议。',
  ],
  available: true,
  submitLabel: '查看账单',
  exampleAddress: 'EQDINqOe0scM5oYJW_84vV6PXap0cTFCQOAtwu_AenUpu3uN',
  autoDetectPrefixes: ['EQ', 'UQ', '0:'],
  billPathTemplate: '/bill/gram/:address',
  dataSourceName: 'TonCenter',
  dataSourceUrl: envBaseUrl('GRAM_BASE_URL', 'https://toncenter.com/api/v3'),
  explorerTxUrlTemplate: 'https://tonscan.org/tx/{hash}',
};
