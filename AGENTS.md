# 链上账单工具

## 应用概览

输入 BTC、ETH、TRON 或 Solana 主网地址，服务端通过公开链上接口拉取记录，前端把流水翻译成小白能看懂的账单：结论卡（余额、本批到账/扣款、最近一笔）、月度汇总（笔数 / 收入 / 支出 / 自转 / 费用 / 净额）、逐笔明细（方向 / 金额 / 手续费或费用 / 确认状态 / 交易哈希，可展开看地址），并生成可复制、可导出 CSV 的账单文档。

- 只客观呈现链上已发生的事实，不做身份定性，不荐币。
- 账单页首屏先给「链上事实结论卡」：一句 headline 陈述最关键的链上事实，附中性行为标签、数据完整度与折叠事实明细；余额、月度汇总、逐笔明细默认收进「查看完整账单」折叠区。
- BTC 金额内部统一用聪（sat）计算，展示时除以 1e8 换算 BTC；ETH 金额内部统一用 wei 字符串计算，展示时除以 1e18 换算 ETH；TRON 用 sun（6 位小数），Solana 用 lamports（9 位小数），均以最小单位字符串计算后格式化展示。
- 地址账单本身不持久化：地址在路由里，每次进入实时拉取，服务端带 60s 内存缓存。
- 首页链选择、输入框标签、地址格式说明、占位与未开放文案全部来自后端 `GET /api/chain/config`。当前 BTC、ETH、TRON、Solana 可查询；BSC 提交查询会显示后端返回的明确未开放错误，不生成空账单，也不发起链上解析。
- 后端按链适配器组织：BTC 适配器复用 Esplora 能力，ETH 适配器使用 Routescan，TRON 适配器使用 TronGrid，Solana 适配器使用公共 RPC，BSC 适配器只返回明确未开放错误；新增链改适配器与配置，不改页面结构。
- TRON / Solana 共用一套通用账单页与组件，只统计原生主币；遇到合约/代币转账或程序调用，明细里标注「合约/代币转账，本版未纳入金额」，不把代币金额硬算成主币收付。
- 另有一套管理员后台：每次 BTC 地址查询落一条匿名查询记录（不含查询人身份），后台可看统计、按时间/地址/结果筛选记录、导出查询记录 CSV。前台无需登录，后台需账号口令。

## 已接入链共用账单口径

BTC、ETH、TRON、Solana 使用同一套现金流口径；BSC 本轮尚未接入，不生成账单。

| 项目 | 统一口径 | 各链落地 |
|---|---|---|
| 收入 | 别人转到这个地址 | BTC 只算他人转入；ETH 只算他人普通转入，不含自转与特殊转入；TRON 只算 `TransferContract` 他人转入；Solana 只算 system program 的他人转入；失败交易不记收入 |
| 支出 | 这个地址转出去，含本地址支付的手续费 | BTC `expenseSat` 含本地址手续费；ETH `expenseWei` 含本地址 gas；TRON `expenseAtomic` 含本地址手续费；Solana `expenseAtomic` 含本地址费用 |
| 自转 | 自己转给自己单列，不重复计入收入或支出 | BTC 用 `direction=self` 单列找零；ETH 用 `selfCount` / `selfWei`；TRON / Solana 用 `selfCount` / `selfAtomic`，净额只体现费用 |
| 费用 | 单列本地址实际支付的费用合计 | ETH `gasFeeWei`；TRON `feeAtomic` 汇总带宽费/能量费；Solana `feeAtomic` 汇总交易费用；含自转与失败交易 |
| 特殊转入 | 系统奖励、空投等单独标注 | BTC coinbase 进 `coinbaseSat`；ETH 带合约方法调用的成功转入进 `specialInflowWei` / `specialInflowCount`；TRON / Solana 不单独拆特殊转入，代币/合约流入标注为未纳入金额 |
| 合约/代币 | 不硬算成主币收付 | TRON 的 `TriggerSmartContract` / `TransferAssetContract`、Solana 的非 system program 说明，标 `isContractTransfer=true`；只有本地址实际支付的费用计入扣款 |
| 失败交易 | 转账金额不计到账，本地址实际支付的费用仍计入扣款 | BTC 不返回失败交易；ETH 保留失败明细；TRON 保留 `ret[0].contractRet` 非 SUCCESS 的明细；Solana 保留 `meta.err` 非空的明细；三者均把本地址作为发送方时实际支付的费用计入支出 |
| 待打包 | 不计入已确认合计 | BTC `pendingTxs` 只展示预计变化；ETH / TRON / Solana 只取已确认交易，不轮询待打包 |

净额按各笔实际净变化相加：`收入 + 特殊转入 − 支出 − 自转支付的费用`。BTC 对应 `incomeSat + coinbaseSat − expenseSat`；TRON / Solana 对应 `incomeAtomic − expenseAtomic`，自转只留费用差额。逐笔明细的 `netAtomic` 是每笔 `inflowAtomic − outflowAtomic` 的实际净变化，月度 `netAtomic` 为这些净变化之和。

## 链上事实结论卡（verdict）

- 纯本地规则，不接 AI；`GET /api/verdict?chain=btc|eth|tron|sol&address=...` 复用链适配器已取的账单，不重新请求第三方。
- 只输出可核对的行为事实，不输出风险等级、置信度、身份判断或转账建议。
- 规则自上而下命中即止：接口失败 / 核心字段缺失 / 原生转账方向解析失败 → `unknown`；可见交易 0 笔 → `fresh_address`；收 ≥1 支 0 → `receiving_only`；支 ≥1 收 0 → `sending_only`；最近一笔 ≥180 天 → `long_idle`；最大单笔转入 ÷ 总收入 ≥ 0.8 → `concentrated_inflow`；其余 → `active_recent`。
- 集中转入只作为中性行为记录，headline 与 reasons 只写「最大单笔转入占总收入 X%」等客观比例，不出现可疑、风险、谨慎等定性词。
- `dataCompleteness` 只描述必填字段是否齐全：`字段齐全` 或 `缺 N 项字段`；统计方向、流入、流出、时间与余额字段的缺失项数量。
- `headline` ≤40 字、`reasons` ≤3 条，只包含进账/转出笔数、最近一笔时间、余额、最大单笔占比、未确认笔数等可核对事实。
- TRON / Solana 只用原生主币转账参与判断，跳过 `isContractTransfer=true` 的合约/代币行；如果可见记录全是合约行，返回 `unknown`，不把代币活动硬算成主币收付。
- 地址非法仍抛 400；上游失败降级为 200 + `unknown`；BSC 不进入 verdict DTO，仍按原链入口返回 503 未开放。
- 单元测试：`node --test server/modules/verdict/verdict.rules.spec.ts server/modules/verdict/verdict.copy.spec.ts`，覆盖全新、活跃、只收、只出、长期沉默、集中转入、字段缺失，并断言四类 fixture 与全项目可见文案不含禁用定性词。

## 技术架构

```
client/src/pages/Home/HomePage.tsx      首页容器：加载链配置，失败给重试
client/src/pages/Home/HomeContent.tsx    首页主体：五链选择、地址输入、自动认链、说明
client/src/pages/Home/ChainSelector.tsx  链选择控件（由后端链配置驱动，2/3/5 列响应式）
client/src/pages/Home/HomePageSkeleton.tsx 首页链配置加载骨架
client/src/hooks/useChainConfigs.ts      链配置 react-query hook
client/src/pages/Bill/BillPage.tsx       BTC 账单页（首屏结论卡 → 折叠区：余额 → 待打包 → 逐笔明细 → 每月收付 → 限制）
client/src/pages/EthBill/EthBillPage.tsx ETH 账单页（首屏结论卡 → 折叠区：余额 → 逐笔明细 → 每月收付 → 限制）
client/src/pages/Account/AccountBillPage.tsx TRON / Solana 通用账单页（首屏结论卡 → 折叠区：余额 → 每月收付 → 逐笔明细 → 限制）
client/src/components/account/*          TRON / Solana 通用结论卡、月度汇总、逐笔表格与详情、状态/方向徽标、限制说明、账单文档
client/src/components/verdict/*         链上事实结论卡、加载骨架与信息不足降级展示
client/src/components/bill/BillDetailsSection.tsx 账单页「查看完整账单」折叠区
client/src/hooks/useVerdict.ts          结论卡 react-query hook
client/src/api/verdict/index.ts         结论卡请求出口
client/src/utils/verdict.ts             结论字段缺失 / null / 非法值时降级 unknown
client/src/hooks/useAccountBill.ts       TRON / Solana 账单 react-query hook
client/src/components/btc/*             BTC 结论卡、逐笔列表/表格、待打包、账单文档、名词注解、地址类型等展示组件
client/src/components/eth/*             ETH 结论卡、逐笔表格/明细、失败三行说明、每月收付、状态徽标、账单文档与限制说明
client/src/hooks/useBtcBill.ts          react-query 拉取 BTC 账单，并轮询待打包轻量快照
client/src/hooks/useEthBill.ts          react-query 拉取 ETH 账单
client/src/api/btc/index.ts             前端链账单请求出口（统一入口与 BTC 旧入口）
client/src/utils/btc.ts                 聪→BTC、日期格式化、BTC 地址校验
client/src/utils/eth.ts                 wei→ETH、gwei、gasUsed 格式化与 ETH 地址校验
client/src/utils/eth-summary.ts         ETH 单笔白话、金额口径、累计收付
client/src/utils/eth-failure.ts         ETH 失败原因、该怎么办与原始调用证据
client/src/utils/glossary.ts            名词注解词条（聪 / BTC / ETH / wei / gas / 手续费 / 确认数 / mempool 等）
client/src/utils/tx-summary.ts          BTC 单笔白话总结、输入地址类型聚合
client/src/utils/bill-document.ts       BTC 账单文本与 CSV 生成
client/src/utils/eth-bill-document.ts   ETH 账单文本与 CSV 生成
client/src/utils/account.ts             最小单位格式化、TRON/Solana 地址校验重导出
client/src/utils/account-summary.ts     通用单笔白话、金额口径、累计收付
client/src/utils/account-bill-document.ts 通用账单文本与 CSV 生成
server/modules/btc/                     BTC 账单接口与 BtcChainAdapter（双节点备用），返回账单时写入查询记录
server/modules/eth/                     ETH 账单服务、Routescan 客户端与 EthChainAdapter
server/modules/tron/                    TRON 账单服务、TronGrid 客户端与 TronChainAdapter
server/modules/solana/                  Solana 账单服务、RPC 客户端与 SolanaChainAdapter
server/common/utils/account-summary.ts  TRON / Solana 通用月度汇总
server/modules/chain/                  链适配器接口、BTC/ETH/BSC/TRON/Solana 配置、注册表与 /api/chain 统一入口
server/modules/verdict/                结论规则配置、纯规则引擎、账单→规则输入映射、/api/verdict 接口与单测
server/modules/query-log/               查询记录写入、筛选分页、统计聚合、CSV 生成
server/modules/admin/                   管理员登录、会话守卫、统计/记录/导出接口
shared/api.interface.ts                 前后端共享类型与固定取值
shared/eth-address.ts                   ETH 地址校验
shared/base58.ts                        base58 编解码
shared/tron-address.ts                  TRON 地址校验与 41 开头 hex 归一化
shared/solana-address.ts                Solana 32 字节 base58 公钥校验
client/src/pages/Admin/                 后台登录、统计概览、查询记录
client/src/pages/NotFound/NotFound.tsx  应用自有 404 页
client/src/components/admin/            后台布局、会话守卫、图表、筛选与记录表格
client/src/api/admin/                   后台请求出口（401/403 触发会话过期事件）
client/src/hooks/useAdmin.ts            后台会话、登录、统计、记录与导出 hooks
```

- BTC 数据源：`https://mempool.space/api` 优先，失败自动切换 `https://blockstream.info/api`，每个请求 10s 超时；链顶高度取 `/blocks/tip/height`，失败时用本批交易最高块高兜底。
- ETH 数据源：`https://api.routescan.io/v2/network/mainnet/evm/1/etherscan/api`，免 key；余额走 `module=account&action=balance`，交易走 `module=account&action=txlist&sort=desc&offset=51`，链顶走 `module=proxy&action=eth_blockNumber`。每个请求 10s 超时，服务端缓存 60s；429 或 5xx 退避重试 2 次，最终失败抛 503，不返回空账单。
- TRON 数据源：`https://api.trongrid.io`（TronGrid，免 key）；余额走 `/v1/accounts/{address}`，交易走 `/v1/accounts/{address}/transactions?only_confirmed=true&limit=50&order_by=block_timestamp,desc`，链顶走 `POST /wallet/getnowblock`。单请求 45s 超时，服务端缓存 60s；429 或 5xx 退避重试 2 次；HTTP 200 但 `success=false` / `Error` 也存在时按上游失败抛 503。
- Solana 数据源：`https://solana-rpc.publicnode.com`（公共 RPC，免 key）；`getBalance` 取余额，`getSignaturesForAddress(limit=51)` 取签名，再逐笔 `getTransaction`（必须带 `maxSupportedTransactionVersion: 1`）。并发读取 5 笔，单请求 30s 超时，服务端缓存 60s；429 或 5xx 退避重试 2 次，最终失败抛 503，不返回空账单。
- BTC 法币估值：BTC/USD 取 `https://mempool.space/api/v1/prices`，USD/CNY 取 `https://open.er-api.com/v6/latest/USD`，均免 key、公开可访问；服务端缓存 60s，失败结果缓存 30s 避免连续打外部接口；价格失败只隐藏估值，不影响账单响应。ETH 暂不做法币估值。
- BTC 状态字段：coinbase 用 `vin[].is_coinbase === true`；RBF 信号用未确认交易任一 `vin[].sequence < 0xfffffffe`；未确认只用 `status.confirmed === false`。Esplora 不返回"已被替换 / 被丢弃 / 冲突"字段，界面不猜测这些状态。
- ETH 状态字段：失败交易用 `isError === '1'` 或 `txreceipt_status === '0'` 判断；失败交易保留在明细里并标注，转账金额不计到账，但本地址支付的 gas 计入扣款。
- BTC 账单本身不持久化；每次 BTC 地址查询在应用 PG 的 `btc_query_record` 落一条匿名记录（地址、成功与否、累计收付、笔数、时间）；`refresh=1` 的后台刷新不重复记一条。ETH 查询不写查询记录；不使用插件。
- 前端请求统一 `axiosForBackend`；错误文案读 `error.response?.data?.error?.message`（见 `client/src/api/btc/index.ts` 的 `getChainErrorMessage`）。

### 接口契约

`GET /api/chain/config` → `ChainConfigList`：返回 btc / eth / bsc / tron / sol 的链 key、显示名、地址标签、地址格式说明、占位与未开放文案、是否可用、示例地址、自动识别前缀、账单路由模板和数据源名称/基址。前端所有链文案都从这里读取。

`GET /api/verdict?chain=:chain&address=:address` → `AddressVerdict`：`:chain` 只接受 `btc` / `eth` / `tron` / `sol`。返回 `verdict`（`fresh_address` / `active_recent` / `long_idle` / `receiving_only` / `sending_only` / `concentrated_inflow` / `unknown`）、`headline`（≤40 字事实描述）、`reasons`（≤3 条可核对事实）、`dataCompleteness`（`字段齐全` 或 `缺 N 项字段`）。不含 `level` 与 `confidence`。上游失败返回 200 + unknown，地址非法返回 400。

`GET /api/chain/:chain/address/:address` → `ChainAddressBill`：统一链账单入口，`:chain` 为 `btc` / `eth` / `bsc` / `tron` / `sol`。BTC 返回 `BtcAddressBill`；ETH 返回 `EthAddressBill`；TRON / Solana 返回 `AccountAddressBill`；BSC 返回 503 `CHAIN_NOT_AVAILABLE` 和明确的未开放消息，不返回空账单；未知链返回 400。带 `?refresh=1` 时绕过服务端 60s 缓存。

`AccountAddressBill` 字段：`chain`、`symbol`、`decimals`、`address`、`balanceAtomic`、`txCount`、`failedCount`、`contractTransferCount`、`confirmedTxs`、`monthlySummaries`、`tipHeight`、`tipLabel`、`feeLabel`、`generatedAt`、`source`、`truncated`、`dataSourceName`、`dataSourceUrl`、`scopeNotes`、`explorerTxUrlTemplate`。

`AccountTxItem` 字段：`hash`、`direction`（`in` / `out` / `self` / `null`）、`valueAtomic`、`inflowAtomic`、`outflowAtomic`、`netAtomic`、`feeAtomic`、`feeBearer`、`feeParts`、`isError`、`isContractTransfer`、`contractNote`、`statusText`、`failureReason`、`confirmations`、`from`、`to`、`contractAddress`、`blockTime`、`blockHeight`（TRON 块高 / Solana slot）、`rawType`。

`AccountMonthlySummary` 字段：`month`、`txCount`（成功笔数）、`failedCount`、`incomeAtomic`、`expenseAtomic`、`selfCount`、`selfAtomic`、`feeAtomic`、`netAtomic`。

`GET /api/btc/address/:address` → `BtcAddressBill`：兼容旧入口，内部转调 `BtcChainAdapter`，与统一入口同口径。

`GET /api/btc/address/:address/mempool` → `BtcMempoolSnapshot`：只返回当前待打包交易哈希与数量，供 BTC 账单页轮询，不写查询记录。

- BTC 400：地址格式不合法 / 上游无法识别；ETH 400：不是 0x 开头的 42 位十六进制地址。
- BTC 503：两个公开节点都不可用；ETH 503：Routescan 请求最终失败。
- BTC 返回字段：`chain`、`dataSourceName`、`addressType`、`chainStats`（含 `utxoCount`）、`mempoolStats`、`balanceSat`、`fiatValuation`、`confirmedTxs`、`pendingTxs`、`monthlySummaries`、`tipHeight`、`generatedAt`、`source`、`truncated`
- ETH 返回字段：`chain='eth'`、`address`、`balanceWei`、`txCount`、`failedCount`、`confirmedTxs`、`monthlySummaries`、`tipHeight`、`generatedAt`、`source='routescan'`、`truncated`、`dataSourceName`、`dataSourceUrl`
- ETH 单笔字段：`hash`、`direction`、`valueWei`、`inflowWei`、`outflowWei`、`netWei`、`gasFeeWei`、`feeBearer`、`isSpecialInflow`、`isError`、`confirmations`、`from`、`to`、`gasLimit`、`gasUsed`、`gasPriceWei`、`blockTime`、`blockHeight`、`nonce`、`methodId`、`functionName`、`input`
- ETH 月度字段：`month`、`txCount`（成功笔数）、`failedCount`、`incomeWei`、`specialInflowWei`、`specialInflowCount`、`expenseWei`、`selfCount`、`selfWei`、`gasFeeWei`、`netWei`
- ETH `truncated` 用 `offset=51` 判定：上游返回超过 50 笔时为 true；刚好 50 笔且没有更多记录时不误报。
- TRON 400：不是 T 开头、34 位 base58 且解码后为 21 字节 TRON 地址；Solana 400：不是 32 字节 base58 公钥。
- TRON 503：TronGrid 请求最终失败；Solana 503：公共 RPC 请求最终失败。
- `fiatValuation` 为 BTC 余额的 USD/CNY 参考估值；价格不可用时为 `null`，前端整行隐藏。
- BTC 单笔字段：`direction`、`inflowSat`、`outflowSat`、`changeSat`、`netSat`、`feeSat`、`feeBearer`（`self` / `counterparty` / `none`）、`isCoinbase`、`rbfSignaled`、`confirmed`、`confirmations`、`inputAddresses` / `outputAddresses`、`blockTime`、`blockHeight`、`mempoolSeenAt`
- 方向：`in` 收入 / `out` 支出 / `self` 自转（BTC 找零单独标注）。
- BTC `truncated` 按上游统计总数是否超过本批返回条数判断：`chainStats.txCount > confirmedTxs.length` 或 `mempoolStats.txCount > pendingTxs.length` 才为 true。
- BTC `monthlySummaries` 只统计已确认交易，按 `Asia/Shanghai` 归月；`txCount` 含系统奖励交易，另用 `coinbaseCount` / `coinbaseSat` 单列奖励，`incomeSat` 只含他人转账到账，`netSat = incomeSat + coinbaseSat − expenseSat`。
- 法币估值只折当前余额，不逐笔折算本批到账/扣款；USD/CNY 各保留 2 位小数，使用等宽数字，旁注"仅供参考，价格随行情波动"，不出现涨跌、买卖等投资建议话术。价格取不到时整行隐藏，不显示 0 或编造价格。

### 后台接口

- `POST /api/admin/auth/login`：账号口令登录，设置 HttpOnly 会话 Cookie；`GET /api/admin/auth/session` 回读登录态；`POST /api/admin/auth/logout` 退出。
- `GET /api/admin/stats` → `AdminStats`：总查询次数、不重复地址数、热门地址 Top 8、最近 8 条记录、近 30 天查询趋势。
- `GET /api/admin/records` → `AdminQueryRecordPage`：`page` / `pageSize`（≤100）/ `address`（模糊）/ `from` / `to`（北京时间自然日）/ `success`（`true` 成功、`false` 失败，省略为全部）。
- `GET /api/admin/records/export`：按同一筛选条件导出查询记录 CSV，最多 5000 行，响应头 `X-Export-Truncated` 标明是否截断。
- 四个后台接口统一走 `AdminSessionGuard`，无有效会话返回 401；无效登录同样返回 401。后台请求遇到 401/403 时前端派发会话过期事件，自动回到登录页。

### BTC 业务规则

- 地址校验：`1` 开头 base58（Legacy）、`3` 开头 base58（P2SH）、`bc1` 开头 bech32/bech32m（SegWit / Taproot）。
- 收入 = 该地址出现在 `vout.scriptpubkey_address` 的金额之和；支出 = 出现在 `vin.prevout.scriptpubkey_address` 的金额之和（含手续费）。
- 同一笔交易里既有输入又有输出 → `self` 自转，返回转入部分作为找零金额。
- `feeSat` 取交易的 `fee`；`feeBearer` 标出手续费由谁承担：纯收入为 `counterparty`（付款方），转出 / 自转为 `self`（本地址）。
- `confirmations = tipHeight − block_height + 1`，待打包为 0；`inputAddresses` 按 `vin.prevout` 聚合，`outputAddresses` 按 `vout.scriptpubkey_address` 聚合，均标出 Legacy / P2SH / Native SegWit / Taproot 以及是否本地址。
- 待打包交易优先按 `mempoolSeenAt` 从新到旧排序；该时间只在 mempool.space 的 `/v1/transaction-times` 可用时写入，无法取得时保持上游顺序并在界面不显示时长。
- BTC 账单页每 45 秒轮询一次轻量待打包快照，切回前台时也会检查；只有待打包哈希集合变化才强制重拉账单。
- 每笔 BTC 交易生成一句白话（方向、金额、手续费、确认状态），账单文本与 CSV 同步输出该句、确认数、手续费承担方和输入地址类型。
- 名词注解覆盖：聪、BTC、手续费、确认数、mempool（待打包池）、找零、UTXO、SegWit、Taproot（另含 Legacy / P2SH）。
- `status.confirmed === false` 只进 `pendingTxs`，标「待打包」，不计入月度汇总与合计。
- 待打包交易如果 `mempoolSeenAt` 已超过 24 小时，单笔提示「手续费给低了，矿工不愿打包，提高手续费或等」；时间未知时不猜测超时。
- BTC 月度汇总当前沿用上游毛额：`incomeSat` 含自转找零，`expenseSat` 是本地址实际被扣金额（含本地址付的手续费），`netSat = incomeSat + coinbaseSat − expenseSat`；自转找零在逐笔明细单列。ETH 月度已按共用口径把自转本金从收入/支出剔除。
- 待打包金额在界面上写「预计到账 / 预计扣款 / 预计净变化」，不与「还没上链」并列成已发生金额。RBF 只作为"确认前可能被更高手续费交易替换"的信号，不写成已经替换。
- coinbase 是区块新发行的出块奖励，界面徽标写「系统奖励」，说明里明确"不是有人转给你、不计作转账收入"；只进入 `coinbaseSat`，不进入 `incomeSat`。
- 被替换、被丢弃、冲突的交易 Esplora 不提供状态字段，且通常已从地址交易列表消失；不要根据 RBF 信号推断"已被替换"，也不要把未确认交易计入已确认合计。
- 复制账单文本与 CSV 使用同一套账单数据：文本按「每月收付 → 逐笔明细 → 待打包」组织；CSV 第一行是表头，地址、生成时间和范围说明放在末尾账单信息行。

### TRON 业务规则

- 地址校验：`T` 开头、34 位 base58，解码后为 25 字节（21 字节地址 + 4 字节校验），用于展示；与 TronGrid 比较时统一转成 41 开头小写 hex。
- 交易取 `only_confirmed=true`，最多 50 笔；不含待打包、TRC-20 代币余额和合约内部转账。
- 只把 `rawType=TransferContract` 且 `contractRet=SUCCESS` 的交易当成原生 TRX 转账：`amount` 为 sun；`owner_address` 是发送方，`to_address` 是接收方。
- 其他 `TransferAssetContract`（TRC-10）、`TriggerSmartContract` 等标 `isContractTransfer=true`，`contractNote` 写「合约/代币转账，本版未纳入金额」；如果本地址是发送方，`outflowAtomic` 只计实际支付的 `fee`，不把 `call_value` 当普通转账。
- 方向：发送方和接收方都是本地址为 `self`；只有发送方为本地址为 `out`；只有接收方为本地址为 `in`；无法判断（例如只看到合约地址）为 `null`。
- 费用：`feeAtomic` 取交易 `fee`（sun），`feeParts` 从 `energy_fee` / `net_fee` 拆成「能量费」「带宽费」；`feeBearer` 本地址发送为 `self`，纯收入为 `counterparty`，无法判断为 `none`。
- 状态：`ret[0].contractRet` 为 `SUCCESS` 才是成功；`resMessage` 是十六进制文本，解码失败或为空写「接口不提供」。
- `confirmations = tipHeight − blockNumber + 1`；`blockTime` 秒级 Unix 时间；`tipLabel` 为「最新块高」，`feeLabel` 为「手续费」。
- 月度按 `Asia/Shanghai` 归月；`txCount` 只算成功交易，`failedCount` 单列失败；`expenseAtomic` 含失败转出以及本地址付费的合约调用实际支付的手续费，`feeAtomic` 含自转与失败交易；`selfAtomic` 只单列成功自转本金。

### Solana 业务规则

- 地址校验：32 字节 base58 公钥，长度通常 32–44 位。
- 余额走 `getBalance` 全量；交易取 `getSignaturesForAddress` 最近最多 50 笔签名，逐笔 `getTransaction` 拉详情，必须传 `maxSupportedTransactionVersion: 1`，否则 version 1 交易会报 -32015。
- 只把 system program 的 `transfer` 指令当成原生 SOL 转账：优先用 `parsed.instructions` 的 `source` / `destination`，对不上时用 `preBalances` / `postBalances` 与 `accountKeys` 对齐；金额单位为 lamports。
- 非 system program 的指令（含 memo / compute budget 之外的程序）标 `isContractTransfer=true`，`contractNote` 写「合约/代币转账，本版未纳入金额」；不解析 SPL 代币金额。
- 方向：来源和接收都是本地址为 `self`；只有来源为本地址为 `out`；只有接收为本地址为 `in`；合约行无法判断时为 `null`。
- 费用：`meta.fee` 为 lamports，`feeBearer` 本地址是 fee payer 为 `self`，纯收入为 `counterparty`，无法判断为 `none`；`feeParts` 为 `null`。
- 状态：`meta.err` 为 `null` 才是成功；失败原因结构化输出 `meta.err`，并附 `meta.logMessages` 末尾日志；接口没有独立 revertReason。
- `confirmations = max(1, tipSlot − slot + 1)`；`blockHeight` 存 slot；`tipLabel` 为「最新槽位」，`feeLabel` 为「费用」。
- 月度归月、`txCount` / `failedCount` / `incomeAtomic` / `expenseAtomic` / `selfAtomic` / `feeAtomic` / `netAtomic` 口径与 TRON 相同；失败转出与合约调用只把本地址实际支付的费用计入支出。

### ETH 业务规则

- 地址校验：`0x` 开头 + 40 位十六进制，共 42 位；进入账单页前统一为小写。
- 余额取 Routescan 全量 `balance`，是地址当前全部 ETH 主币余额，不是本批交易相加。
- 交易取 `txlist` 最近最多 50 笔普通交易；`to` 为空表示合约创建；不含 ERC-20 / NFT 代币转账、合约内部转账和代币余额。
- 方向：`from` 是本地址且 `to` 不是 → `out`；`to` 是本地址且 `from` 不是 → `in`；两者都是本地址 → `self`。
- 金额：`valueWei` 是交易声明的转账金额；`inflowWei` 为失败时 0、否则本地址收到的 value；`outflowWei` 为本地址发出的 value 加本地址支付的 gas；`netWei = inflowWei − outflowWei`。
- 特殊转入：`to` 是本地址、`from` 不是，且交易带方法调用（`methodId` 非 `0x` 或 `functionName` 非空）的成功转入，标记 `isSpecialInflow=true`，不计入普通收入，逐笔徽标写「特殊转入」，金额旁写「特殊转入到账」。接口不提供空投标记，不能仅凭金额判断空投。
- `gasFeeWei = gasUsed × gasPriceWei`；`feeBearer`：本地址发出为 `self`，纯收入为 `counterparty`，无转账为 `none`。
- `confirmations = tipHeight − blockNumber + 1`；所有 `txlist` 交易都按已确认展示，不做 ETH 待打包轮询。
- 失败交易（`isError=1` 或 `txreceipt_status=0`）保留在明细里，`inflowWei=0`；如果本地址是发送方，只把实际支付的 gas 计入 `outflowWei`。界面用红色「失败」徽标，说明转账金额未生效、gas 仍会扣。
- 失败交易点开后依次给「人话原因 / 该怎么办 / 原始调用证据」。判断按方法与特征：transfer / transferFrom 失败归为代币余额不足或代币合约限制；approve 失败归为代币合约拒绝授权；swap* 失败归为滑点过低或价格变动过快；addLiquidity 失败归为授权额度或币余额不足；`gasUsed >= gasLimit` 优先归为 gas 给少了；方法不认识时只写「这笔合约调用被拒绝，具体原因接口不提供（推测）」。
- 原始调用证据由方法名、选择器、calldata 参数摘要组成；接口不返回 revert 原因文本时写「接口不提供」，禁止编造 revert 字符串。
- `monthlySummaries` 按 `Asia/Shanghai` 归月；`txCount` 只算成功交易，`failedCount` 单列失败笔数。`incomeWei` 只含他人普通转入；`specialInflowWei` / `specialInflowCount` 单列带合约方法调用的成功转入（接口不提供空投标记）；`expenseWei` 是本地址转给他人的实际扣款（含本地址 gas，不含自转本金）；`selfWei` / `selfCount` 单列自转本金；`gasFeeWei` 汇总本地址支付的全部 gas（含自转与失败交易）；`netWei` 按每笔 `netWei` 相加，自转只体现 gas 支出。
- ETH 账单文本与 CSV 由 `eth-bill-document.ts` 生成：文本按「每月收付 → 逐笔明细」组织；CSV 含月度汇总、合计、明细和账单信息行。
- 名词注解覆盖：ETH、wei、gas 费、交易失败、ETH 地址；不把 BTC 特有的聪 / UTXO / RBF / coinbase 概念带进 ETH 页面。

## 设计规范

### 场景约束

- 产品定位：普通持币者在转账前查看地址的链上记录，用起来像一份干净、留白充足的地址记录回执，而不是区块浏览器或后台管理台。
- 应用类型：业务工具；判定理由：要核对数字与结论，但首屏只回答一个问题，完整数据收进折叠区。
- 使用者与场合：普通持币者 / 需要核对一笔转账的人，在电脑或手机上临时使用，不是长时间盯盘的交易台。
- 视觉主角：账单页首屏的「链上事实结论卡」。
- 信息密度：首屏极低，只留结论；展开后高密度，表格密而有序，金额一律等宽数字。
- 页面结构：C 端无全局导航，轻量顶栏；后台使用独立顶栏与两项导航（统计概览 / 查询记录）。后台入口不在 C 端页面露出。
- 后台页面与 C 端共享同一套色彩、字体、圆角；不做暗色后台。后台统计卡、筛选卡、表格卡统一 `surface-card`、`p-5`（md `p-6`），记录表格横向滚动承载长地址。
- 404 页复用前台品牌标识与浅灰纸面，提供返回首页入口。
- 工作面板：无。
- 用户风格要求：背景接近白的浅灰纸面，正文墨色；不要米色、牛皮纸、橙色主调；品牌强调色只选一个克制的深墨绿/青系；绿/橙/红/灰只给方向徽标与失败状态使用，结论卡统一中性色；卡片 16–20px 大圆角、柔和弥散阴影、细边框或无边框；字体无衬线，标题层级分明，留白充足；结论卡是首屏视觉主体；不套现成后台模板或组件库默认皮相。
- 应用身份：不展示；单页工具只保留任务标题与自有品牌标识，界面任何位置不出现平台名称或署名。

### 视觉方向：静水核账

（内部代号，不得出现在任何界面文案）

| 项 | 取值 | 用途 | 出处 |
|---|---|---|---|
| 背景 | hsl(160 12% 97%) | 页面底色 | 接近白的浅灰纸面，带一点冷绿灰 |
| 正文 | hsl(170 18% 10%) | 文字 | 深墨色，不用纯黑 |
| 主色 | hsl(170 46% 20%) | 主按钮、链接、选中、品牌标识 | 深池水色，唯一品牌强调色 |
| 强调色 | hsl(170 40% 30%) | 仅用于小圆点、少量图标与进度 | 主色的浅一档，不另起色相 |
| 边框 | hsl(166 12% 90%) | 分隔线、输入框、细描边 | 冷灰纸纤维 |
| 语义色 | 收入 hsl(152 42% 31%) / 待打包 hsl(36 78% 40%) / 支出 hsl(2 58% 47%) / 中性 hsl(170 8% 46%) | 只给方向徽标与失败状态 | 低饱和，与墨绿同一体系 |
| 字体 | 标题 Noto Sans SC 600/700 / 正文 Noto Sans SC 400/500 / 数字 Manrope 400–600 | 无衬线，靠字号与字重分层 |
| 圆角 | 卡片 22px / 内层 16px / 按钮 12px / 胶囊 full | |
| 阴影 | 卡片轻弥散阴影，浮层加深一档；不使用硬边阴影 | |
| 图标线宽 | 1.6px | 全应用统一 |
| 字号阶梯 | 11 / 12 / 13 / 14 / 18 / 24 / 32 / 44 / 56px | 辅助 / 表格 / 正文 / 小标题 / 区块标题 / 页标题 / 结论标题 / 首页大标题 |
| 点睛样式 | 无固定道具；辨识度放在结论卡的大留白、单一深墨绿与柔和卡片层次 | 不出现纸张纹理、齿孔、邮戳、票据道具 |
| 动效 | 入场 rise 0.42s / 面板展开 0.2s / 悬停底色加深 + 轻微浮起 | 尊重 prefers-reduced-motion |
| 配图风格 | 无 | 业务工具不配装饰图 |

### 间距

- 容器 `max-w-[1120px]`，水平内边距 20px（md 32px）。
- 区块间距 24–32px；卡片内边距 20px（md 28px）；并列卡片 gap 12–16px。
- 表格单元格纵向 16px；内容不贴卡片边缘。

### 页面实现约束

- 信息层级围绕小白看事实：最近发生了什么 → 为什么 → 需要时再看流水。账单页首屏只给「链上事实结论卡」（headline、中性行为标签、数据完整度、折叠事实明细、口径说明）；余额、待打包、月度汇总、逐笔明细统一收进「查看完整账单」折叠区，默认不展开。展开后 BTC 先余额与待打包，再逐笔与月度；ETH / TRON / Solana 先余额、月度、逐笔。不要退回「统计卡 + 表格」的通用后台结构。
- 结论卡是首屏唯一视觉主体：大圆角、白底、柔和阴影、充足留白；结论标题 32–44px，统一使用正文墨色，信息不足时用中性灰；不使用绿/橙/红三级风险色，不显示置信度百分比。字段缺失、`null`、算不出、非法枚举一律按 `unknown` 样式与事实文案展示，禁止出现空白、`NaN`、`undefined`、`null`。
- 结论卡底部固定展示「仅陈述链上已发生的事实，不代表风险判断，也不构成投资建议。」；该句为产品指定的固定说明，不参与禁用词扫描。
- 不再使用米色、牛皮纸、橙色顶栏、橙色徽章、粗描边卡片、票据齿孔（`.receipt-edge`）与纸张网格（`.paper-grid`）；不套任何现成后台模板或组件库默认皮相。
- BTC 结论卡余额下方一行展示 `参考估值 US$ x · ¥ y`，紧跟"仅供参考，价格随行情波动"；价格为空时不占位、不显示 0。ETH / TRON / Solana 结论卡不展示法币估值，改为标注余额来源（Routescan / TronGrid / Solana 公共 RPC）。
- 首页搜索框上方链选择由 `GET /api/chain/config` 驱动，默认选第一个可用链；采用胶囊分段选择，选中态为深墨绿实底白字，未选中为白底细边；链图标用内联 SVG，不引外网图标库；前端不硬编码链名、地址格式、占位和未开放文案。未开放链提交查询后显示后端返回的明确未开放错误，不展示空账单、不报错、不空白；输入其他链能识别的地址前缀时按配置自动切换。
- 桌面端明细用表格，`lg` 以下改成逐笔卡片列表，金额、日期、哈希用 `.tnum`。表格只出现在折叠后的完整账单区。
- 颜色、字体、圆角只用 `tailwind-theme.css` 变量与 `index.css` 全局类，禁止写死色值；状态色用 `--status-income` / `--status-expense` / `--status-pending` / `--status-self`，且只用于语义，不做装饰。
- 卡片统一用 `surface-card`（22px 圆角 + 柔和阴影），内层用 `surface-soft` / `surface-inset`（16–18px）；不要叠加多层卡片边框。
- 金额、日期、地址、哈希加 `.tnum`；页标题用 `.font-display`；金额按各链最小单位换算展示：BTC / ETH 8 位，TRON 6 位，Solana 9 位。
- BTC 系统奖励和 RBF 用文字徽标（「系统奖励」「可被替换」）加一句白话，不只靠颜色；coinbase 不显示成普通「收入」。
- ETH 失败交易用文字徽标（「交易失败」）加一句白话，转账金额不显示成已到账；gas 由谁支付要在金额旁标清。
- TRON / Solana 失败交易同样用文字徽标（「交易失败」）加一句「转账失败，只扣费用」；TRON 费用列写「手续费」，Solana 写「费用」，不出现 gas 字样。
- TRON / Solana 的合约/代币转账行用「合约/代币」徽标，金额列显示为未纳入，不显示成 0 或编造金额；如果本地址支付了费用，费用列照实展示。
- 悬停：卡片 / 按钮至少变化两样（底色、阴影、轻微上浮），表格行只加深底色；选中态比悬停更明确。
- 名词注解：虚线下划线 + `cursor-help`，点击用 Popover 说明，不跳出当前页；只放在账单页字段旁，不堆独立术语页。
- 所有异步区块 loading 用同构 Skeleton，禁止「加载中…」纯文本；错误态给可重试入口。
- 公开接口限制（BTC 通常最多 50 笔已确认 + 50 笔待打包，不含铭文/BRC-20/Runes 代币余额；ETH 通常最多 50 笔普通交易，不含 ERC-20 / NFT / 合约内部转账；TRON 通常最多 50 笔已确认交易，不含 TRC-20 / TRC-10 代币余额；Solana 通常最多 50 笔已确认交易，不含 SPL 代币余额）必须在首页与账单页如实标注；只有上游统计总数超过本次返回条数时才提示还有更早记录。结论卡底部固定注明：基于最近一批可见记录（约最近 50 笔），不等于完整历史，规则只陈述链上特征、不做身份定性。
- 文案只描述事实：不写「被盗 / 跑路 / 洗钱」等定性，不荐币、不带单。

### 后台数据与鉴权

- BTC 查询记录写入 `btc_query_record`，字段为地址、是否成功、累计收到/发出（聪）、交易笔数、查询时间；写入失败只记日志，不影响前台账单响应。失败记录在表格与导出 CSV 中的累计收付、交易笔数显示为「—」，不写成 0。ETH 查询不写查询记录。
- 管理员账号存 `btc_admin_account`（scrypt 哈希），会话存 `btc_admin_session`（只存 token SHA-256 哈希，12 小时过期）。账号口令不在代码与文档中保存，初始账号由 DDL 初始化。
- 后台不做注册、找回口令、多角色权限；管理员入口只有 `/admin/login`，登录后进入 `/admin` 与 `/admin/records`。
- 应用是公开访问，后台登录不依赖平台登录；`anon` 角色保留账号、会话与查询记录的读取策略，仅供服务端后台接口使用，HTTP 层仍由 `AdminSessionGuard` 拦截。不要改成只允许 `authenticated`，否则匿名管理员无法用口令登录。

### 配图清单

无。
