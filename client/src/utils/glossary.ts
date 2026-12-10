export interface GlossaryEntry {
  label: string;
  description: string;
}

export const GLOSSARY = {
  sat: {
    label: '聪',
    description:
      '聪是比特币的最小单位，1 BTC = 100,000,000 聪。账单内部按聪计算，展示时再换算成 BTC。',
  },
  btc: {
    label: 'BTC',
    description:
      'BTC 是比特币主网的原生货币单位，账单里的金额都表示多少 BTC。',
  },
  balance: {
    label: '余额',
    description:
      '地址当前还没花掉的 BTC 总和，来自链上全量统计，不是只算本批次拉到的交易。',
  },
  batch: {
    label: '本批',
    description:
      '公开接口一次只能返回最近一小批交易，本批就是这次实际拉到的记录，不等于地址的完整历史。',
  },
  fee: {
    label: '手续费',
    description:
      '手续费是发起交易的人付给矿工的费用，从付款方的币里扣除；只是收款的地址不需要支付。',
  },
  confirmations: {
    label: '确认数',
    description:
      '交易被打包进区块后算 1 次确认，之后每多一个区块加 1。确认数越多，交易被回滚的可能性越小。',
  },
  mempool: {
    label: '待打包池（mempool）',
    description:
      'mempool 是等待矿工打包的交易池。交易已经广播出去、但还没进区块时会停在这里，通常几分钟到几小时。',
  },
  change: {
    label: '找零',
    description:
      '找零是付款后转回自己地址的剩余金额。它在账单里看起来像一笔收入，实际没有新增资金。',
  },
  utxo: {
    label: 'UTXO',
    description:
      'UTXO 是地址里一笔笔还没花掉的收款，像钱包里的零钱。地址余额就是所有 UTXO 相加。',
  },
  inputs: {
    label: '资金来源',
    description:
      '这笔交易花掉了哪些地址里的币。一个地址的币可能来自多笔旧收款，所以一笔转账会用到多个来源。',
  },
  coinbase: {
    label: '系统奖励（coinbase）',
    description:
      '区块出块奖励：系统新发行的 BTC 发给矿工或验证者，不是任何人转来的钱，不计作他人转账收入。',
  },
  rbf: {
    label: 'RBF（可替换）',
    description:
      'RBF 是 Replace-By-Fee 的缩写。交易带 RBF 标记时，允许用另一笔手续费更高的交易替换它；确认前不要当成最终结果。',
  },
  segwit: {
    label: 'Native SegWit',
    description:
      'Native SegWit 是 bc1q 开头的地址格式，属于较新的隔离见证地址。',
  },
  taproot: {
    label: 'Taproot',
    description:
      'Taproot 是 bc1p 开头的地址格式，属于较新的地址格式。',
  },
  legacy: {
    label: 'Legacy',
    description: 'Legacy 是最早的 1 开头地址格式。',
  },
  p2sh: {
    label: 'P2SH',
    description:
      'P2SH 是 3 开头的地址格式，常见于多签钱包或需要兼容旧钱包的场景。',
  },
  eth: {
    label: 'ETH',
    description:
      'ETH 是以太坊主网的原生货币单位，账单里的金额都表示多少 ETH。',
  },
  wei: {
    label: 'wei',
    description:
      'wei 是以太坊的最小单位，1 ETH = 1,000,000,000,000,000,000 wei。账单内部按 wei 计算，展示时换算成 ETH。',
  },
  gas: {
    label: 'gas 费',
    description:
      'gas 是执行一笔以太坊交易消耗的计算量。手续费 = gasUsed × gasPrice，由发送方支付；交易失败也会消耗 gas。',
  },
  failed: {
    label: '交易失败',
    description:
      '交易失败表示链上执行回滚，转账金额没有生效；如果本地址是发送方，实际支付过的 gas 仍会从余额里扣掉。',
  },
  ethAddress: {
    label: 'ETH 地址',
    description:
      'ETH 地址以 0x 开头，后面是 40 位十六进制字符，共 42 位。',
  },
} as const satisfies Record<string, GlossaryEntry>;

export type GlossaryKey = keyof typeof GLOSSARY;
