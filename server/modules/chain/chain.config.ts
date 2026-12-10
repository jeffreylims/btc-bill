import type { ChainConfig } from '@shared/api.interface';

const ETH_UNAVAILABLE = '以太坊查询暂未开放，当前仅支持 BTC 地址。';
const BSC_UNAVAILABLE = '币安链查询暂未开放，当前仅支持 BTC 地址。';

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
    '只统计 BTC 转账，不含铭文、BRC-20、Runes 等代币；只列链上已经发生的事实，不判断风险，也不构成投资建议。',
  ],
  available: true,
  submitLabel: '查看账单',
  exampleAddress: 'bc1qzmtn0q92ayejt2hpffvlktcpmyy7vvsd06sefu',
  autoDetectPrefixes: ['1', '3', 'bc1'],
  billPathTemplate: '/bill/:address',
};

export const ETH_CHAIN_CONFIG: ChainConfig = {
  key: 'eth',
  name: '以太坊',
  symbol: 'ETH',
  fullName: 'Ethereum',
  addressLabel: 'ETH 地址',
  addressFormat: '0x 开头的 42 位地址',
  addressHints: [],
  placeholder: '该链查询暂未开放',
  unavailableMessage: ETH_UNAVAILABLE,
  eyebrow: 'ETH 主网 · 查询暂未开放',
  intro: ETH_UNAVAILABLE,
  scopeNotes: [ETH_UNAVAILABLE],
  available: false,
  submitLabel: '查看账单',
  exampleAddress: null,
  autoDetectPrefixes: ['0x'],
  billPathTemplate: null,
};

export const BSC_CHAIN_CONFIG: ChainConfig = {
  key: 'bsc',
  name: '币安链',
  symbol: 'BSC',
  fullName: 'BNB Smart Chain',
  addressLabel: 'BSC 地址',
  addressFormat: '0x 开头的 42 位地址（与以太坊格式相同）',
  addressHints: [],
  placeholder: '该链查询暂未开放',
  unavailableMessage: BSC_UNAVAILABLE,
  eyebrow: 'BSC 主网 · 查询暂未开放',
  intro: BSC_UNAVAILABLE,
  scopeNotes: [BSC_UNAVAILABLE],
  available: false,
  submitLabel: '查看账单',
  exampleAddress: null,
  autoDetectPrefixes: ['0x'],
  billPathTemplate: null,
};
