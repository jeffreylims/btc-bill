# 链上账单接口契约

本文件是前端渲染的唯一依据。页面只做「把字段放到对应位置」，不再判断方向、汇总月度、翻译失败原因或生成结论文案。

- 基础前缀：`/api/v1`
- 响应：`application/json; charset=utf-8`
- 所有金额字段同时包含「最小单位原值」和「展示字符串」。前端直接使用 `display` / `signedDisplay`，不要再次换算小数位。
- 所有中文文案（结论、徽标、月度列名、失败原因、限制说明、账单文档）都由服务端返回，前端不要硬编码业务文案。
- 时间字符串已按 `Asia/Shanghai` 格式化；`generatedAt` 是 ISO 时间。

## 1. 链配置

`GET /api/v1/chain/config`

返回：

```ts
interface ChainConfigList {
  chains: ChainConfig[];
}

interface ChainConfig {
  key: 'btc' | 'eth' | 'bsc' | 'tron' | 'sol' | 'gram';
  name: string;
  symbol: string;
  fullName: string;
  addressLabel: string;
  addressFormat: string;
  addressHints: { prefix: string; label: string }[];
  placeholder: string;
  unavailableMessage: string;
  eyebrow: string;
  intro: string;
  scopeNotes: string[];
  available: boolean;
  submitLabel: string;
  exampleAddress: string | null;
  autoDetectPrefixes: string[];
  billPathTemplate: string | null;
  dataSourceName: string;
  dataSourceUrl: string | null;
  explorerTxUrlTemplate: string | null;
}
```

字段说明：

| 字段 | 含义 | 空值 / 特殊值 |
|---|---|---|
| `key` | 链标识 | 固定枚举，见第 5 节 |
| `name` / `symbol` / `fullName` | 链中文名 / 币种符号 / 全名 | 不会为空 |
| `addressLabel` | 输入框标签 | 不会为空 |
| `addressFormat` | 地址格式说明 | 不会为空 |
| `addressHints` | 地址前缀提示 | 可为空数组 |
| `placeholder` | 输入框占位 | 不会为空 |
| `unavailableMessage` | 未开放链的提示 | 可用链为空字符串 |
| `eyebrow` / `intro` | 首页链卡片文案 | 不会为空 |
| `scopeNotes` | 首页「能看到什么」说明 | 可为空数组 |
| `available` | 当前是否可查询 | 六链均为 `true`；BSC 需部署环境配 `BSC_API_KEY` 才有数据 |
| `submitLabel` | 提交按钮文案 | 不会为空 |
| `exampleAddress` | 示例地址 | 未接入时为 `null` |
| `autoDetectPrefixes` | 输入时自动切链的前缀 | 可为空数组 |
| `billPathTemplate` | 账单路由模板，含 `:address` | 未开放链为 `null` |
| `dataSourceName` | 数据源展示名 | 不会为空 |
| `dataSourceUrl` | 数据源基址 | 未接入时为 `null` |
| `explorerTxUrlTemplate` | 交易哈希浏览器模板，含 `{hash}` | 未接入时为 `null` |

## 2. 地址账单（展示模型）

`GET /api/v1/chain/:chain/address/:address`

### 参数

| 参数 | 位置 | 必填 | 说明 |
|---|---|---|---|
| `chain` | path | 是 | `btc` / `eth` / `bsc` / `tron` / `sol` / `gram` |
| `address` | path | 是 | 链地址，需 URL 编码 |
| `refresh` | query | 否 | `1` 绕过服务端 60 秒缓存；其他值等同不传 |

### 顶层返回

```ts
interface ChainBillView {
  schemaVersion: 1;
  chain: 'btc' | 'eth' | 'tron' | 'sol' | 'gram';
  chainName: string;
  symbol: string;
  decimals: number;
  address: string;
  addressTypeLabel: string | null;
  generatedAt: string;
  generatedAtText: string;
  source: string;
  sourceName: string;
  sourceUrl: string;
  conclusionLayout: 'balance' | 'stats';
  conclusion: ViewConclusion;
  balanceLabel: string;
  balance: ViewAmount;
  balanceNote: string;
  fiatText: string | null;
  fiatNote: string | null;
  metrics: ViewMetricCard[];
  latest: ViewTx | null;
  latestEmptyText: string;
  pendingCount: number;
  pendingNotice: string | null;
  monthly: ViewMonthly;
  txs: ViewTx[];
  pendingTxs: ViewTx[];
  txTitle: string;
  txSubtitle: string;
  pendingTitle: string;
  pendingSubtitle: string;
  emptyTitle: string;
  emptyText: string;
  limitsTitle: string;
  limits: string[];
  scopeNote: string;
  document: ViewDocument;
  truncated: boolean;
  hasAnyTx: boolean;
  /** 账单指纹：事实字段规范化后的 SHA-256，64 位小写 hex */
  fingerprint: string;
  /** 指纹前 16 位，页面与 PDF 明文展示 */
  fingerprintShort: string;
}
```

| 字段 | 含义 | 空值 / 特殊值 |
|---|---|---|
| `schemaVersion` | 契约版本 | 固定 `1` |
| `chain` / `chainName` / `symbol` | 链标识 / 中文名 / 币种 | 不会为空 |
| `decimals` | 展示小数位 | BTC `8`、ETH `18`、TRON `6`、Solana `9` |
| `address` | 归一化后的地址 | 不会为空 |
| `addressTypeLabel` | 地址类型徽标，如 `Native SegWit（bc1q 开头）` | TRON / Solana 为 `null` |
| `generatedAt` | 账单生成时间（ISO） | 不会为空 |
| `generatedAtText` | 生成时间展示文本，已带「（北京时间）」 | 不会为空 |
| `source` / `sourceName` / `sourceUrl` | 上游标识 / 展示名 / 基址 | `sourceUrl` 不会为空，未接入时为空字符串 |
| `conclusionLayout` | 结论区布局：`balance`（余额 + 本批合计 + 最近一笔）或 `stats`（四张指标卡） | 不会为空 |
| `balanceLabel` / `balance` / `balanceNote` | 余额标签 / 金额 / 口径说明 | 不会为空 |
| `fiatText` / `fiatNote` | 法币参考估值文本 / 说明 | 价格不可用时为 `null`，此时整块不渲染 |
| `metrics` | 余额下方指标卡，`balance` 布局 3 张、`stats` 布局 4 张 | 不会为空数组 |
| `latest` | 最近一笔（可来自已确认或待打包） | 没有交易时为 `null`，渲染 `latestEmptyText` |
| `pendingCount` / `pendingNotice` | 待打包笔数 / 一句提示 | 无待打包时 `pendingNotice` 为 `null` |
| `monthly` | 月度汇总 | 无交易时 `rows` 为空数组 |
| `txs` | 已确认逐笔明细，按时间从新到旧 | 可为空数组 |
| `pendingTxs` | 待打包逐笔明细 | 可为空数组 |
| `txTitle` / `txSubtitle` | 明细区标题 / 副标题 | 不会为空 |
| `pendingTitle` / `pendingSubtitle` | 待打包区标题 / 副标题 | 不会为空 |
| `emptyTitle` / `emptyText` | 无任何交易时的空态标题 / 文案 | 不会为空 |
| `limitsTitle` / `limits` | 限制区标题 / 条目 | `limits` 不为空数组 |
| `scopeNote` | 结论卡底部口径说明 | 不会为空 |
| `document` | 可复制 / 可导出账单文档 | 不会为空 |
| `truncated` | 上游还有更早记录未返回 | `false` 表示本批已覆盖可见全部 |
| `hasAnyTx` | 是否存在任意可见交易 | `false` 时渲染空态 |
| `fingerprint` | 账单指纹：链、地址、余额、三数字、月度汇总、逐笔明细按固定字段顺序规范化后的 SHA-256 | 固定 64 位小写 hex；生成时间、法币、来源、缓存标记、限制文案不纳入 |
| `fingerprintShort` | 指纹前 16 位 | 等于 `fingerprint.slice(0, 16)`，供页面与 PDF 页脚明文展示 |

### 指纹校验接口

`GET /api/v1/chain/:chain/address/:address/fingerprint?fingerprint=<64 位 hex>`（旧 `/api/chain/...` 同样可用）挂同一前台限流守卫，服务端按同一口径复算该地址账单并比对。

```ts
interface BillFingerprintCheck {
  chain: BillViewChain;
  address: string;
  expected: string;        // 归一化为小写后的传入值
  fingerprint: string;     // 服务端复算结果
  fingerprintShort: string;
  match: boolean;
}
```

- 指纹格式不合法（非 64 位十六进制）返回 `400 BAD_REQUEST` + 「指纹格式不正确：应为 64 位十六进制字符」；地址非法沿用现有 `400` 口径。
- 指纹纳入的事实：链、地址、余额（最小单位）、三数字对应的合计、月度汇总（最小单位）、逐笔明细（哈希 / 方向 / 最小单位金额 / 费用 / 失败与特殊标记 / 区块与时间）。
- 不纳入指纹：生成时间与展示串、法币估值、来源名称与 URL、新鲜度与缓存标记、限制与范围文案、待打包交易、确认数、链顶高度。
- 明细与月度行按稳定键排序后参与计算，同一批数据即使上游返回顺序不同，指纹仍一致。

### ViewAmount

```ts
interface ViewAmount {
  raw: string;            // 最小单位原值，可能带负号
  display: string;        // 绝对值展示，已按币种小数位格式化
  signedDisplay: string;  // 带符号展示，0 时为 "0"
  symbol: string;         // BTC / ETH / TRX / SOL
  tone: ViewTone;         // 金额颜色语义
}
```

- `raw` 是最小单位：BTC 聪、ETH wei、TRON sun、Solana lamports。
- `display` / `signedDisplay` 已包含千分位与固定小数位，前端直接渲染。
- `tone` 只决定颜色，不参与业务判断。

### ViewConclusion

```ts
interface ViewConclusion {
  verdict: VerdictKind;
  kindLabel: string;
  headline: string;
  reasons: string[];
  dataCompleteness: string;
  isUnknown: boolean;
  disclaimer: string;
  scopeLine: string;
}
```

| 字段 | 说明 |
|---|---|
| `verdict` | 行为分类枚举，见第 5 节 |
| `kindLabel` | 分类中文标签，直接显示 |
| `headline` | 不超过 40 字的事实结论，直接作为结论卡主标题 |
| `reasons` | ≤3 条可核对事实，直接作为明细列表 |
| `dataCompleteness` | `字段齐全` 或 `缺 N 项字段` |
| `isUnknown` | 信息不足时为 `true`，用于中性灰样式 |
| `disclaimer` | 结论卡底部固定免责声明 |
| `scopeLine` | 结论卡底部数据范围说明 |

### ViewMetricCard

```ts
interface ViewMetricCard {
  icon: 'wallet' | 'in' | 'out' | 'activity';
  label: string;
  value: string;
  hint: string;
  extra: string | null;
  tone: ViewTone;
}
```

`value` 已是完整展示字符串（含符号与单位），`hint` 是一句口径说明，`extra` 是可选补充（如待打包笔数）。

### ViewMonthly

```ts
interface ViewMonthly {
  title: string;
  subtitle: string;
  summaryText: string;
  emptyText: string;
  note: string;
  columns: ViewMonthColumn[]; // { key, label, align: 'left'|'right'|'center' }
  rows: ViewMonthRow[];
  total: ViewMonthRow | null;
}

interface ViewMonthRow {
  key: string;
  month: string;   // YYYY-MM
  label: string;   // 如「2026 年 12 月」
  cells: Record<string, ViewMonthCell>;
}

interface ViewMonthCell {
  display: string;
  note: string | null;
  tone: ViewTone;
}
```

- 列由 `columns` 决定，前端不要写死列名或列顺序。
- 每行按 `columns` 顺序取 `row.cells[column.key]`；缺失时显示 `—`。
- 合计行 `total` 为 `null` 时不渲染合计。
- 月度金额均为展示字符串，可能带 `+` / `-`。

### ViewTx

```ts
interface ViewTx {
  key: string;
  hash: string;
  direction: 'in' | 'out' | 'self' | null;
  directionBadge: ViewBadge;
  badges: ViewBadge[];
  amount: ViewAmount;
  amountLabel: string;
  summary: string;
  status: ViewBadge;
  timeText: string;
  confirmationText: string;
  confirmations: number;
  fee: ViewAmount;
  feeLabel: string;
  feeOwnerText: string;
  feeDetailText: string | null;
  blockHeightText: string;
  net: ViewAmount;
  fields: ViewField[];
  notes: string[];
  from: string | null;
  to: string | null;
  toFallback: string | null;
  addressGroups: ViewAddressGroup[];
  failure: ViewFailure | null;
  contractLabel: string | null;
  contractAddress: string | null;
  isPending: boolean;
  pendingHint: string | null;
  explorerUrl: string | null;
}

interface ViewField {
  label: string;
  value: string;
  hint: string | null;
  tone: ViewTone;
}

interface ViewAddressGroup {
  title: string;
  emptyText: string;
  rows: { address: string; label: string; amount: string; isSelf: boolean }[];
}

interface ViewFailure {
  /** 失败原因来源：链上重放 / 取不到 / 方法名推测 */
  source: 'onchain' | 'unavailable' | 'heuristic';
  /** 失败类别：insufficient-balance / insufficient-allowance / slippage / expired / zero-or-restricted / out-of-gas / unknown */
  category: string | null;
  title: string;
  /** 发生了什么（人话） */
  reason: string;
  /** 为什么会这样 */
  why: string;
  action: string;
  evidence: string[];
}
```

| 字段 | 含义 | 空值 / 特殊值 |
|---|---|---|
| `key` | 列表 key，唯一 | 不会为空 |
| `hash` | 交易哈希 | 不会为空 |
| `direction` | 机器方向 | 无法判断时为 `null` |
| `directionBadge` | 方向徽标，直接显示 `label`（收入 / 支出 / 自转 / 方向未知） | 不会为空 |
| `badges` | 附加徽标（特殊转入、系统奖励、可被替换、合约/代币），不含 `directionBadge` | 可为空数组 |
| `amount` | 该笔对本地址的金额 | 合约/代币未纳入时展示值为 `—` |
| `amountLabel` | 金额旁说明，如「特殊转入到账」 | 不会为空 |
| `summary` | 一句白话说明 | 不会为空 |
| `status` | 状态徽标 | 不会为空 |
| `timeText` | 交易时间展示 | 待打包时为打包状态文案 |
| `confirmationText` | 确认状态展示 | 不会为空 |
| `confirmations` | 确认数，待打包为 `0` | 不会为负 |
| `fee` / `feeLabel` / `feeOwnerText` | 费用金额 / 费用列名 / 费用承担方 | 不涉及费用时金额为 0 |
| `feeDetailText` | 费用拆分说明 | 无拆分时为 `null` |
| `blockHeightText` | 区块高度 / 槽位展示 | 不会为空 |
| `net` | 该笔净变化 | 不会为空 |
| `fields` | 展开后的字段键值列表 | 可为空数组 |
| `notes` | 展开后的补充说明 | 可为空数组 |
| `from` / `to` | 发送方 / 接收方 | 缺失时为 `null` |
| `toFallback` | 接收方缺失时的替代展示 | 通常为 `null` |
| `addressGroups` | 输入 / 输出地址分组 | 可为空数组 |
| `failure` | 失败原因：`source` 标来源，`reason` 发生了什么、`why` 为什么、`action` 怎么办、`evidence` 原始证据 | 成功交易为 `null`；`source=unavailable` 时退回方法名推测，证据里标注「链上执行结果未取到」 |
| `contractLabel` / `contractAddress` | 合约标签 / 合约地址 | 非合约交易为 `null` |
| `isPending` | 是否待打包 | 布尔值 |
| `pendingHint` | 待打包补充提示 | 非待打包为 `null` |
| `explorerUrl` | 区块浏览器链接 | 无模板时为 `null` |

### ViewDocument

```ts
interface ViewDocument {
  title: string;
  metaLines: string[];
  sections: { title: string; emptyText: string; rows: { primary: string; secondary: string[] }[] }[];
  footer: string;
  text: string;        // 可直接复制的完整账单文本
  csvFileName: string; // 导出文件名
  csvContent: string;  // 可直接下载的 CSV 内容
}
```

`text` 与 `csvContent` 由服务端生成，前端只负责复制 / 下载，不要再拼装。

## 3. 兼容接口

以下接口保留，返回同一份服务端数据，页面不需要使用：

| 接口 | 返回 | 说明 |
|---|---|---|
| `GET /api/chain/:chain/address/:address` | `ChainBillView` | 旧账单入口，内部转调 v1 展示模型 |
| `GET /api/verdict?chain=&address=` | `AddressVerdict` | 旧结论入口，只返回 `verdict` / `headline` / `reasons` / `dataCompleteness` |
| `GET /api/chain/config` | `ChainConfigList` | 旧链配置入口，与 v1 同数据 |

`/api/verdict` 在上游失败时仍返回 `200` + `verdict: "unknown"`，保持旧行为；地址非法仍返回 `400`。

## 4. 错误模型

所有失败都返回非 2xx 状态码，并带结构化错误体，不会返回空账单冒充成功：

```ts
interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    httpStatus: number;
    details?: string;
    fieldErrors?: Record<string, string[]>;
    timestamp?: number;
  };
}
```

| 场景 | HTTP | `error.code` | `error.message` |
|---|---|---|---|
| 地址格式不合法 | `400` | `BAD_REQUEST` | 具体地址格式说明 |
| 不支持的链标识 | `400` | `BAD_REQUEST` | `不支持的链：xxx` |
| BSC 未配 key / 上游不可用 | `503` | `CHAIN_NOT_AVAILABLE` | `币安链数据服务暂时不可用，请稍后重试` |
| 上游节点最终失败 | `503` | `SERVICE_UNAVAILABLE` | 对应上游失败说明 |
| 未知异常 | `500` | `INTERNAL_ERROR` | `服务器内部错误` |

前端错误提示读取 `error.response?.data?.error?.message`，取不到再用兜底文案。

## 5. 枚举

### 链

```ts
type ChainKey = 'btc' | 'eth' | 'bsc' | 'tron' | 'sol' | 'gram';
type BillViewChain = 'btc' | 'eth' | 'tron' | 'sol' | 'gram';
```

GRAM 为账号链（与 `tron` / `sol` 同构）：金额字段为最小单位 nanogram 字符串，`decimals` 为 9；地址只接受 `EQ` / `UQ` 开头的 48 位友好格式或 `0:` / `-1:` 开头 66 位原始格式；扣款与费用含本地址为每笔交易支付的网络费；contract/代币消息 `amount.tone` 为 `neutral`、`amountLabel` 为「合约/代币转账，金额未纳入」；失败交易 `status.label` 为「交易失败」，不计到账，费用照扣。

### 行为分类（`conclusion.verdict`）

| 值 | 中文标签 | 含义 |
|---|---|---|
| `fresh_address` | 全新地址 | 可见交易 0 笔 |
| `active_recent` | 有收有支 | 近期既有进账也有转出 |
| `long_idle` | 长期沉默 | 最近一笔 ≥180 天 |
| `receiving_only` | 只收不出 | 有进账、无转出 |
| `sending_only` | 只出不进 | 有转出、无进账 |
| `concentrated_inflow` | 单笔集中 | 最大单笔转入占总收入 ≥80% |
| `unknown` | 信息不足 | 接口失败或核心字段缺失 |

### 交易方向（`tx.direction`）

| 值 | 含义 |
|---|---|
| `in` | 收入：别人转到本地址 |
| `out` | 支出：本地址转出 |
| `self` | 自转：本地址转给自己 |
| `null` | 无法判断（如只有合约调用信息） |

### 颜色语义（`ViewTone`）

| 值 | 用途 |
|---|---|
| `income` | 进账金额、成功方向 |
| `expense` | 转出金额、失败状态 |
| `self` | 自转 |
| `pending` | 待打包 |
| `primary` | 特殊转入、品牌强调 |
| `neutral` | 中性数字、无变化 |

`ViewTone` 只用于样式，不代表业务判定；前端维护一张 tone → className 的映射即可。

### 常见状态徽标 `status.label`

服务端会返回中文标签（如 `已确认`、`待打包`、`交易失败`、`成功`）。前端直接显示，不要解析字符串做业务分支。

### 浏览器交易意图（`tx.txType` / `tx.humanReadable`）

`GET /api/v1/explorer/tx/:txid` 在交易展示模型上额外返回意图分类，供详情页顶部一句话讲清钱怎么动的：

| `txType` | 判定规则 | `humanReadable` |
|---|---|---|
| `mining` | 输入含 coinbase | 系统奖励（挖矿/打包） |
| `self-transfer` | 输入地址与输出地址存在交集 | 自转/找零（资产仍在你的控制下） |
| `transfer` | 其余：收款方为输出中不在输入集合的地址 | 普通转账：向某地址转移 X BTC |

口径说明：`transfer` 的收款金额为所有对方输出金额合计；多个收款方时文案取首个地址并标「等 N 个地址」；输出无有效地址时降级为只写金额。待确认交易由前端每 10 秒轮询重取，已确认即停，组件卸载清除定时器；不使用 WebSocket / SSE。

## 6. 空值与失败展示约定

| 数据情况 | 接口表现 | 前端表现 |
|---|---|---|
| 地址合法但没有任何交易 | `200`，`txs=[]`、`pendingTxs=[]`、`latest=null`、`hasAnyTx=false` | 结论卡正常展示；明细区显示 `emptyTitle` / `emptyText` |
| 只有待打包交易 | `200`，`txs=[]`、`pendingTxs` 非空、`latest` 可能来自待打包 | 先展示待打包区 |
| 法币价格不可用 | `200`，`fiatText=null` | 整行估值不渲染 |
| 合约/代币转账 | `200`，该笔 `amount.display` 为 `—`，`badges` 含合约/代币标签 | 金额列显示未纳入，不显示 0 |
| 失败交易 | `200`，`failure` 非空、`status.label` 为失败 | 展示失败面板与红色徽标 |
| 上游最终失败 | `503` + 错误体 | 错误卡片 + 重试 |
| 地址非法 | `400` + 错误体 | 错误卡片 + 换地址 |
| BSC 上游不可用 | `503` + `CHAIN_NOT_AVAILABLE` | 显示数据源不可用文案，不渲染空账单 |

### 6.1 失败原因解码口径（EVM）

**来源三态**（`failure.source`）：

- `onchain`：对失败交易在原块高做 `eth_call` 重放，取到真实 revert data 并解码。
- `unavailable`：节点无历史状态（archive 未开放）、超时、RPC 不支持或重放未复现；退回方法名推测，证据里标注「链上执行结果未取到」。
- `heuristic`：未重放，仅按方法名 / 选择器推测。

**归类对照**（revert data 解码，标准选择器 `Error(string)=0x08c379a0`、`Panic(uint256)=0x4e487b71`）：

| 类别 | 选择器 / 关键词 | 发生了什么 | 为什么 | 怎么办 |
|---|---|---|---|---|
| `insufficient-balance` | Error(string) 含 `exceeds balance` / `insufficient balance` | 持币不够这笔转账金额 | 余额少于要转出的数量，或被冻结 / 限制 | 核对余额、小额试转，仍失败联系发行方 |
| `insufficient-allowance` | `exceeds allowance` / `insufficient allowance` | 授权给合约的额度不够 | approve 额度用完或未授权 | 重新 approve 足够额度再提交 |
| `slippage` | `slippage` / `too little received` / `insufficient output amount` / `excessive input amount` | 成交价达不到最低要求 | 报价越过保护线 / 滑点下限太严 | 放宽滑点到 1%~2%，刷新报价重提 |
| `expired` | `Expired` / `deadline` | 交易已过期 | 链上时间超过 deadline | 重新发起一笔，生成新有效期 |
| `zero-or-restricted` | `zero address` / `amount zero` / `frozen` / `paused` | 金额为 0，或地址被合约限制 | 禁止零金额 / 零地址，或地址被冻结拉黑 | 核对地址与金额，联系项目方确认状态 |
| `out-of-gas` | `gasUsed>=gasLimit`，或 `out of gas` / Panic | 合约执行把 gas 用完 | gas 上限撑不到完整执行 | 调高 gas limit 20%~50% 重试 |

**真实样本验收（ETH 主网，原块高 `eth_call` 重放）**：在可访问历史状态的 RPC 上对 67 笔真实失败交易重放，结果分布：滑点超限 27、交易过期 13、gas 耗尽 3、原因未知 23（链上回退但未给错误字符串 18、`InvalidFEOpcode` 4、`TRANSFER_FAILED` 1）、重放未复现 1；另有 7 笔在免费节点限流未取到（`unavailable`）。下表为代表性样本，「链上真实 revert → 解码类别 → 页面文案」三者对齐：

| 交易哈希 | 链 | 块高 | 链上真实 revert | 解码类别 | 页面显示（发生了什么 / 为什么 / 怎么办） |
|---|---|---|---|---|---|
| 0x605a319234b2587977965f9f13cc73b824c403e7a116115737c407e2ff681671 | ETH | 10208544 | `UniswapV2Router: INSUFFICIENT_OUTPUT_AMOUNT` | slippage | 兑换没成交，成交价达不到最低要求（滑点超限）；报价提交后变动或滑点下限太严；放宽滑点到 1%~2%、刷新报价重提 |
| 0x46370979e0b93a3f55c87ead9e9076e1f62eb904d64f04c16f3a93a12afd58a0 | ETH | 10208607 | `UniswapV2Router: EXCESSIVE_INPUT_AMOUNT` | slippage | 兑换没成交，输入金额超出可接受范围（滑点方向超限）；报价越过保护线；放宽滑点、刷新报价重提 |
| 0x9a3d4e7d7322dbd0c995ff174fca89f6e5a42654900c86f1d968a3252d219eb7 | ETH | 10208608 | `UniswapV2Router: INSUFFICIENT_OUTPUT_AMOUNT` | slippage | 兑换没成交，成交价达不到最低要求；报价越过保护线；放宽滑点到 1%~2% 重提 |
| 0x02ff8dbdbc86e8150daa7524472b03ccb59d579e08f20765907d42528fcea598 | ETH | 10208628 | `UniswapV2Router: INSUFFICIENT_OUTPUT_AMOUNT` | slippage | 同上：滑点超限；报价变动；放宽滑点重提 |
| 0x50758050ac1d917a544002f8f44850e936c03e656c175d45d24a3e41b7006297 | ETH | 10208636 | `UniswapV2Router: INSUFFICIENT_OUTPUT_AMOUNT` | slippage | 同上：滑点超限；报价变动；放宽滑点重提 |
| 0x52b5814623cafcc36fb5fee05f0aba18f6339c17e07be2307aa5e1f53306638d | ETH | 10208660 | `UniswapV2Router: INSUFFICIENT_OUTPUT_AMOUNT` | slippage | 同上：滑点超限；报价变动；放宽滑点重提 |
| 0x3c7d04e1669bb36bd82629b3d4d4c488883d9de62f877ded45d6fc018e147bc6 | ETH | 10208670 | `UniswapV2Router: INSUFFICIENT_OUTPUT_AMOUNT` | slippage | 同上：滑点超限；报价变动；放宽滑点重提 |
| 0xcd4c47e52b89bc3d33c8e72aed2ffefc1fc68f1c6960d0178d2fba1bc1990495 | ETH | 10208691 | `UniswapV2Router: INSUFFICIENT_OUTPUT_AMOUNT` | slippage | 同上：滑点超限；报价变动；放宽滑点重提 |
| 0xf84edc2d5c633bd56d26fd7f0e426dc6d378a8b8b2c2f5ea6f1b9809b8c6dfbf | ETH | 10208670 | `UniswapV2Router: EXPIRED` | expired | 交易过期被拒绝，有效期已过；链上时间超过 deadline；重新发起一笔生成新有效期 |
| 0xd7f9166f9a99f07838549c529014223645d65f771b34f250a75bd0afe0112b44 | ETH | 10208725 | `UniswapV2Router: EXPIRED` | expired | 同上：交易过期；超过 deadline；重新发起 |
| 0x40a21af12dcf956762760ad599faa9593671a57f5f1119ee6f84e5262f564205 | ETH | 10208768 | `UniswapV2Router: EXPIRED` | expired | 同上：交易过期；超过 deadline；重新发起 |
| 0xfa93e304bb73988df29f26465fc0e600193a23c2e17fa120050868464e92cd75 | ETH | 10208978 | `UniswapV2Router: EXPIRED` | expired | 同上：交易过期；超过 deadline；重新发起 |
| 0x64bbfc3d96a0daf3b7f73c507d80aab499dc7f23c3a85aa1c5c90c8fa75a00e6 | ETH | 10208993 | `UniswapV2Router: EXPIRED` | expired | 同上：交易过期；超过 deadline；重新发起 |
| 0xb839e0893c2ff290f8c4d0ca2401a38480c9dadf77f54df3f991defcca5d95c9 | ETH | 10209003 | `UniswapV2Router: EXPIRED` | expired | 同上：交易过期；超过 deadline；重新发起 |
| 0x3796cbe75b68ffa2c98e737cb6e2034244c845764a76b02b174c298ea63caf10 | ETH | 4634841 | `out of gas`（gas 耗尽，revert data 为空） | out-of-gas | 合约执行没走完就把 gas 用完；gas 上限撑不到完整执行；调高 gas limit 20%~50% 重试 |
| 0x034ef6b5ebc15a1bb9d8c2d40461721300f577e4c416bed15287b70229e7f9f5 | ETH | 10208956 | `UniswapV2: TRANSFER_FAILED` | unknown | 合约调用被拒绝，链上未给可解码原因；在浏览器看 Internal Txns / Logs，联系 DApp 或合约方 |
| 0x802b2217c307b419f62ce83f20f265d4a0297a7b86d41cbae152fbffb45d097e | ETH | 4961781 | `EVM error: InvalidFEOpcode`（gasUsed==gasLimit，按 gas 耗尽判） | out-of-gas | 合约执行中断在无效操作码、gas 耗尽；gas 上限不足或合约代码异常；调高 gas limit 重试，仍报错则联系合约方 |
| 0xf5da77692b6d526a96aa528a9ec0c2e5ffbf63738e3361b6fefb8f905b82fd1e | ETH | 4638818 | revert data 为空（仅 `execution reverted`） | unknown | 合约回退但未带错误字符串；浏览器查 Internal Txns / Logs 后联系合约方 |
| 0x0488bf9dcb10cd1e7eeb007bd1833d6eb548b05aaef8d2fd581e39d79ef1b8f1 | ETH | 4988606 | 免费节点限流（未取到链上结果） | unavailable | 链上执行结果未取到，退回方法名推测；稍后重试或换 archive RPC |
| 0xcd78b5f6774298db49b7e2b98f0a8780a298b644d9d2b62113c10cf4e1d9f499 | ETH | 5005987 | 免费节点限流（未取到链上结果） | unavailable | 链上执行结果未取到，退回方法名推测；稍后重试或换 archive RPC |
| 0x49cad167fdc13593b3f9d16c5706175a7ace5599ba610baf57705c872f033b69 | ETH | 10208613 | 重放返回成功结果，未复现失败 | not-reproduced | 重放未复现该失败，不下失败结论 |

覆盖说明：本批样本链上可解码出 `slippage`、`expired`、`out-of-gas` 三类；`insufficient-balance` / `insufficient-allowance` 未采到带可解码 revert 的真实样本（免费公开样本里这类合约多回退不带错误字符串），待更多样本或 archive 环境补；`unknown` 一律保留链上原始错误，不推测成其他类别；伪造或猜出的文案不得出现在 `onchain` 结论里。BSC 历史状态重放需 archive RPC（`ETH_RPC_URL` / `BSC_RPC_URL`），免费公共节点当前不开放，样本待补。

## 7. 页面渲染顺序

1. 顶栏：返回首页、刷新、账单文档 / 导出、链名、地址类型、生成时间、地址与复制。
2. 结论卡：`conclusion.kindLabel`、`dataCompleteness`、`headline`、可折叠 `reasons`、`disclaimer`、`scopeLine`。
3. 「查看完整账单」折叠区：
   - 结论指标：`balance` + `metrics` + `latest`（`conclusionLayout=balance`），或 `metrics` 四卡（`stats`）。
   - 月度汇总：按 `monthly.columns` 渲染，最后渲染 `monthly.total`。
   - 逐笔明细：先 `pendingTxs`，再 `txs`；每行展示时间、方向徽标、金额、费用、状态、哈希；展开渲染 `summary`、`failure`、`fields`、`feeDetailText`、`addressGroups`、`contractLabel`、`notes`、`explorerUrl`。
   - 限制说明：`limitsTitle` + `limits` + `scopeNote`。
4. 账单文档弹窗：渲染 `document.sections`，复制 `document.text`，下载 `document.csvContent`（文件名 `csvFileName`）。

前端不需要、也不允许根据方向、金额、月份、失败字段再做计算或分类。

## 8. 账单 PDF

`GET /api/v1/chain/:chain/address/:address/bill.pdf`（旧路径 `/api/chain/:chain/address/:address/bill.pdf` 等价），`?refresh=1` 语义与账单接口一致。

- 成功：`200`，`Content-Type: application/pdf`，`Content-Disposition: attachment`，响应头 `X-Bill-Pdf-Pages`（1–3）、`X-Bill-Pdf-Truncated`（`true` 表示因 3 页上限截断明细）、`Cache-Control: no-store`。
- PDF 内容只读同一份 `ChainBillView`：地址、链、生成时间、三数字、月度汇总、逐笔明细、限制说明，与页面显示一字不差；PDF 层不重算金额、笔数、方向、月度汇总。
- 禁用词命中（风险 / 可疑 / 谨慎 / 安全 / 建议打钱 / 跑路 / 骗子 / 混币 / 置信度或评级百分比）：`503`，错误体 `SERVICE_UNAVAILABLE`，文案「这份账单里有不适合导出的措辞，暂时不能生成 PDF，请在页面上继续查看。」，不产出半成品文件。
- 地址非法 `400`，BSC 未配 key / 上游不可用 `503 CHAIN_NOT_AVAILABLE`，与账单接口同一错误模型；限流与账单接口共用 `BillRateLimitGuard`（`429` + `Retry-After`）。

## 9. 对外 API key

公开接口（`/chain/config` 之外的 `/chain/:chain/address/:address`、指纹校验、`bill.pdf`、`POST /shares`）都接受可选 API key。

- 鉴权头：`Authorization: Bearer <key>`；平台预览网关会占用 `Authorization` 时可改用 `X-Api-Key: <key>`。
- Key 格式：`bk_` + 24 字节 base64url（约 46 字符）；明文只在管理后台签发成功那一次返回，服务端只存 SHA-256 哈希与前缀 / 末位。
- 带 key 请求：计入该 key 的「每分钟配额」（计数表滑动窗口，落 Postgres）与「累计配额」（库内原子累加），`usedTotal` / `lastUsedAt` 同步更新；不占公开 `BillRateLimitGuard` 的 IP / 地址额度。
- 不带 key：完全跳过 key 计量，走既有 IP 30 次/分钟、地址 20 次/小时公开限流，两套计数互不抵扣。
- 超配额：`429`，错误体 `TOO_MANY_REQUESTS`，带 `Retry-After`，不返回账单内容。每分钟超额文案「这把 API key 每分钟最多调用 N 次，请 X 秒后再试。」；累计超额文案「这把 API key 的累计调用额度（N 次）已用完，请联系管理员调整额度或签发新的 key。」
- Key 不存在或已吊销：`401`，错误体 `UNAUTHORIZED`；不存在时「API key 无效，请检查 Authorization: Bearer 里的 key」，已吊销时「这把 API key 已失效，请向管理员申请新的 key」。

管理端（`Authorization: Bearer <后台会话 token>`）：

| 方法 | 路径 | 请求 | 响应 |
|---|---|---|---|
| GET | `/api/admin/v1/api-keys` | — | `{ items: AdminApiKeySummary[] }`，字段 `id` / `name` / `maskedKey`（前缀…末四位）/ `quotaPerMinute` / `quotaTotal`（0 表示累计不限）/ `usedTotal` / `lastUsedAt` / `revoked` / `revokedAt` / `createdAt` / `createdBy`，不含明文与哈希 |
| POST | `/api/admin/v1/api-keys` | `{ name, quotaPerMinute?, quotaTotal? }`（缺省 60 / 10000） | `{ key, item }`，`key` 是明文，只此一次；`item` 同上结构 |
| PUT | `/api/admin/v1/api-keys/:id/revoke` | — | `{ success: true }`，之后用该 key 调用返回 `401` |
