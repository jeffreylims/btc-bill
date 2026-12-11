# 链上账单工具

## 应用概览

输入 BTC、ETH、TRON 或 Solana 主网地址，服务端通过公开链上接口拉取记录，前端把流水翻译成小白能看懂的账单：对账抬头（本批到账 / 本批扣款 / 地址余额三个大数字 + 一句 headline）、月度汇总（笔数 / 收入 / 支出 / 自转 / 费用 / 净额）、逐笔明细（方向 / 金额 / 手续费或费用 / 确认状态 / 交易哈希，可展开看地址），并生成可复制、可导出 CSV 的账单文档。

- 只客观呈现链上已发生的事实，不做身份定性，不荐币。
- 账单页首屏是一张对账单票据，自上而下固定四段：地址行（地址 + 地址类型徽标 + 账单生成时间）→ 三个大数字（本批到账 / 本批扣款 / 地址余额）→ headline 结论与两三条事实理由 → 逐笔明细表格；月度汇总排在明细表之后，口径与限制说明收在最末。首屏不折叠、不收进卡片，三个大数字任何屏宽都要首屏可见。
- BTC 金额内部统一用聪（sat）计算，展示时除以 1e8 换算 BTC；ETH 金额内部统一用 wei 字符串计算，展示时除以 1e18 换算 ETH；TRON 用 sun（6 位小数），Solana 用 lamports（9 位小数），均以最小单位字符串计算后格式化展示。
- 地址账单本身不持久化：地址在路由里，每次进入实时拉取，服务端带 60s 内存缓存。
- 首页链选择、输入框标签、地址格式说明、占位与未开放文案全部来自后端 `GET /api/chain/config`。当前 BTC、ETH、TRON、Solana 可查询；BSC 提交查询会显示后端返回的明确未开放错误，不生成空账单，也不发起链上解析。
- 后端按链适配器组织：BTC 适配器复用 Esplora 能力，ETH 适配器使用 Routescan，TRON 适配器使用 TronGrid，Solana 适配器使用公共 RPC，BSC 适配器只返回明确未开放错误；新增链改适配器与配置，不改页面结构。
- TRON / Solana 共用一套通用账单页与组件，只统计原生主币；遇到合约/代币转账或程序调用，明细里标注「合约/代币转账，本版未纳入金额」，不把代币金额硬算成主币收付。
- 另有一套管理员后台（驾驶舱）：每次 BTC 地址查询落一条匿名查询记录（不含查询人身份），后台可看统计、按时间/地址/结果筛选记录、导出查询记录 CSV、改配置、查审计日志、管理会话。前台无需登录，后台需账号口令；连续 5 次口令错误锁定 15 分钟，初始口令未修改前只能进改密页。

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
client/src/pages/ChainBill/ChainBillPage.tsx 通用账单页：只渲染 v1 展示模型，票据式单页布局（地址行 / 三数字 / 结论 / 明细 / 月度 / 限制），不含业务判定
client/src/pages/Bill/BillPage.tsx       BTC 账单页薄包装（读取 :address，渲染 ChainBillPage）
client/src/pages/EthBill/EthBillPage.tsx ETH 账单页薄包装
client/src/pages/Account/AccountBillPage.tsx TRON / Solana 账单页薄包装（读取 :chain 与 :address）
client/src/components/bill/*            通用账单组件：三数字条、结论段、逐笔表格与明细、月度表格、限制、文档、复制/导出
client/src/components/bill/BillSummaryStrip.tsx 首屏三数字条（大屏三栏并排，小屏三行右对齐）
client/src/components/bill/BillHeadline.tsx      headline + reasons + 数据完整度 + 固定说明
client/src/hooks/useBillView.ts          统一账单查询 hook（60s staleTime，路由变化重新拉取）
client/src/api/btc/index.ts              前端链账单与链配置请求出口（/api/v1）
client/src/utils/btc.ts                  前端仅保留的 BTC 展示格式化与地址校验重导出
server/modules/bill-view/                v1 展示模型：视图服务、逐笔构建器、服务端格式化、v1 控制器与旧接口兼容转发
server/modules/btc/                     BTC 账单与 BtcChainAdapter（双节点备用），返回账单时写入查询记录
server/modules/eth/                     ETH 账单服务、Routescan 客户端与 EthChainAdapter
server/modules/tron/                    TRON 账单服务、TronGrid 客户端与 TronChainAdapter
server/modules/solana/                  Solana 账单服务、RPC 客户端与 SolanaChainAdapter
server/common/utils/account-summary.ts  TRON / Solana 通用月度汇总
server/modules/chain/                  链适配器接口、BTC/ETH/BSC/TRON/Solana 配置、注册表与 /api/chain 配置入口
server/modules/verdict/                结论规则配置、纯规则引擎、账单→规则输入映射、单测；接口复用 BillViewService
server/modules/app-config/             配置中心：链开关 / 口径阈值 / 文案模板存库、3s 缓存热生效、缺失回落默认值、改动写审计
server/modules/admin-audit/            审计日志写入与分页查询（登录成功 / 登录失败 / 导出 / 配置修改 / 强制下线）
server/common/utils/client-ip.ts       取客户端 IP 与掩码成 1.2.x.x
shared/api.interface.ts                 前后端共享类型与固定取值
shared/eth-address.ts                   ETH 地址校验
shared/base58.ts                        base58 编解码
shared/tron-address.ts                  TRON 地址校验与 41 开头 hex 归一化
shared/solana-address.ts                Solana 32 字节 base58 公钥校验
client/src/pages/Admin/                 后台登录、统计概览、查询记录
client/src/pages/NotFound/NotFound.tsx  应用自有 404 页
client/src/pages/Admin/AdminConfigPage.tsx / AdminConfigPanels.tsx 配置中心：链开关、口径阈值、文案模板三块独立保存
client/src/pages/Admin/AdminAuditPage.tsx     审计日志：按动作 / 账号 / 日期筛选，20 条分页
client/src/pages/Admin/AdminSessionsPage.tsx 会话管理：列出有效会话，可强制下线
client/src/pages/Admin/AdminPasswordPage.tsx 修改口令（初始口令未改时唯一可达页面）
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

完整字段、单位、空值与失败语义见工程根目录 `CONTRACT.md`；本文件只记架构约束。

`GET /api/v1/chain/config` → `ChainConfigList`：返回 btc / eth / bsc / tron / sol 的链 key、显示名、地址标签、地址格式说明、占位与未开放文案、是否可用、示例地址、自动识别前缀、账单路由模板和数据源名称/基址。前端所有链文案都从这里读取。

`GET /api/v1/chain/:chain/address/:address` → `ChainBillView`：唯一的账单接口，`chain` 取 `btc` / `eth` / `tron` / `sol`，`bsc` 返回 503 `CHAIN_NOT_AVAILABLE`。返回已经翻译好的展示模型：`conclusion`（行为分类 / headline / reasons / 数据完整度）、`balance` 与 `fiatText`、`metrics`、`latest`、`monthly`（列定义 + 行 + 合计）、`txs` / `pendingTxs`（方向徽标、金额人话、费用、状态、失败原因 / 怎么办 / 原始证据、哈希、时间、区块与确认数、是否待打包、是否特殊转入）、`limits`、`scopeNote`、`document`。带 `?refresh=1` 绕过 60 秒缓存。

- 旧 `GET /api/chain/:chain/address/:address` 兼容转发同一 `ChainBillView`；旧 `GET /api/chain/config` 与 v1 同数据。
- `GET /api/verdict` 保留兼容，复用 `BillViewService` 从展示模型提取结论；上游失败返回 200 + unknown，非法地址仍 400。
- 错误模型统一为 `{ error: { code, message, httpStatus, details?, ... } }`：非法地址 400 `BAD_REQUEST`，BSC 未开放 503 `CHAIN_NOT_AVAILABLE`，上游最终失败 503 `SERVICE_UNAVAILABLE`，不返回空账单假装成功。
- 前端只做纯格式化（币种小数位、日期、千分位、地址截断、单位展示）与 tone → 样式映射；方向判定、自转识别、月度汇总、失败原因翻译、结论文案一律在服务端，前端不得出现业务判定分支。

### 后台接口

所有后台接口统一前缀 `/api/admin/v1/`，旧路径 `/api/admin/...` 由同一控制器继承保留兼容，内部调同一服务。

- `POST /api/admin/v1/auth/login`：账号口令登录，设置会话 Cookie；`GET /api/admin/v1/auth/session` 回读登录态（含 `mustChangePassword`）；`POST /api/admin/v1/auth/logout` 退出；`POST /api/admin/v1/auth/password` 修改口令（校验旧口令，scrypt 重算哈希，成功后其他会话失效）。
- 登录失败锁定：`admin_login_attempt` 按用户名与 IP 两个维度分别计数，任一维度累计 5 次锁定 15 分钟；锁定期内直接拒绝、不再比对口令；错误提示统一为「账号或口令不正确」，不区分账号是否存在；登录成功清零该用户与 IP 的失败计数。
- 初始口令强制修改：账号带 `must_change_password`，未改密前除 `session` / `password` / `logout` 外的后台接口返回 403 `FORBIDDEN`（提示先改初始口令），前端 `AdminGuard` 同时重定向到 `/admin/password`。
- 审计：`GET /api/admin/v1/audit`（`page` / `pageSize` ≤100 / `action` / `actor` / `from` / `to`）分页查询，动作取 `login_success` / `login_failed` / `export` / `config_change` / `session_revoke`，每条含时间、账号、掩码 IP、摘要。
- 配置中心：`GET /api/admin/v1/config` 返回 `chains` / `thresholds` / `copy` / `updatedAt` / `updatedBy` 快照；`PUT /api/admin/v1/config/:key`（key 取 `chains.availability` / `verdict.thresholds` / `copy.factual`）整块替换并写 `config_change` 审计。
- 会话管理：`GET /api/admin/v1/sessions` 列出未过期会话（账号、创建时间、最后活动、掩码 IP、是否当前）；`PUT /api/admin/v1/sessions/:id/revoke` 删除该会话 token 哈希并写 `session_revoke` 审计。
- 查询记录新增 `ipMasked` 字段；导出 CSV 默认不含 IP 列，每次导出写 `export` 审计（条数、时间、账号、掩码 IP）。
- `GET /api/admin/v1/stats` → `AdminStats`：总查询次数、不重复地址数、热门地址 Top 8、最近 8 条记录、近 30 天查询趋势。
- `GET /api/admin/v1/records` → `AdminQueryRecordPage`：`page` / `pageSize`（≤100）/ `address`（模糊）/ `from` / `to`（北京时间自然日）/ `success`（`true` 成功、`false` 失败，省略为全部），每条带 `ipMasked`。
- `GET /api/admin/v1/records/export`：按同一筛选条件导出查询记录 CSV（不含 IP 列），最多 5000 行，响应头 `X-Export-Truncated` 标明是否截断。
- 全部后台接口统一走 `AdminSessionGuard`，无有效会话返回 401；无效登录同样返回 401。后台请求遇到 401/403 时前端派发会话过期事件，自动回到登录页。
- 会话 Cookie：HttpOnly、SameSite=Strict、`Secure` 随部署环境；`Path` 为 `/`——平台把业务接口挂在 `/api` 前缀下，设 `Path=/admin` 会让 Cookie 不随接口请求发送，故以 HttpOnly + SameSite=Strict 保证前台脚本读不到后台会话。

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
- 应用类型：业务工具；判定理由：要核对数字与结论，但首屏先给三个数字与一句结论，完整流水在下方依次铺开。- 使用者与场合：普通持币者 / 需要核对一笔转账的人，在电脑或手机上临时使用，不是长时间盯盘的交易台。
- 视觉主角：账单页首屏那一段「三个大数字 + 一句 headline」的对账抬头。
- 信息密度：首屏中等，抬头只放三个数字与一句结论；往下是密而有序的表格，金额一律等宽数字。
- 页面结构：C 端无全局导航，轻量顶栏；后台使用独立顶栏与两项导航（统计概览 / 查询记录）。后台入口不在 C 端页面露出。
- 后台页面与 C 端共享同一套纸墨橙、字体、细线与小圆角；不做暗色后台。后台统计卡、筛选卡、表格卡统一 `.sheet`、`p-5`（md `p-6`），记录表格横向滚动承载长地址。
- 404 页复用前台品牌标识与浅灰纸面，提供返回首页入口。
- 工作面板：无。
- 用户风格要求：背景接近白的浅灰纸面，正文墨色；不要米色、牛皮纸、橙色主调；品牌强调色只选一个克制的暗橙；绿/橙/红/灰只给方向徽标与失败状态使用，结论区统一中性色；整页一张纸，区块用细线分隔，小圆角 6/4/2px；字体无衬线，标题层级分明，留白充足；三个大数字是首屏视觉主体；不套现成后台模板或组件库默认皮相。
- 应用身份：不展示；单页工具只保留任务标题与自有品牌标识，界面任何位置不出现平台名称或署名。

### 视觉方向：存根联

（内部代号，不得出现在任何界面文案）

| 项 | 取值 | 用途 | 出处 |
|---|---|---|---|
| 背景 | hsl(38 26% 95%) | 页面底色 | 单据纸的暖白，不是米黄牛皮纸 |
| 正文 | hsl(26 12% 15%) | 文字 | 打印墨色，不用纯黑 |
| 主色 | hsl(22 64% 37%) | 主按钮、选中链、链接、到账金额 | 单据上的暗橙复写色，唯一强调色 |
| 强调色 | 同主色，只用在 2px 短线、徽标描边与少量图标 | | 不另起色相 |
| 边框 | hsl(30 14% 84%) | 细线分隔、输入框、表格压线 | 单据压线 |
| 语义色 | 到账 hsl(22 64% 37%) / 扣款与其他状态 hsl(26 12% 18%) / 待打包与自转 hsl(28 8% 45%) | 只给金额文字与状态徽标 | 只保留一组色相，不再有绿/红多套 |
| 字体 | 标题 Noto Sans SC 600 / 正文 Noto Sans SC 400–500 / 数字 Manrope 400–600 | 无衬线，靠字号与字重分层 |
| 圆角 | 纸面 6px / 小块与按钮 4px / 徽标 2px | 票据是方的，不做大圆角 |
| 阴影 | 不用；只有弹窗浮层一档 `--shadow-md` | |
| 图标线宽 | 1.6px | 全应用统一 |
| 字号阶梯 | 11 / 12 / 13 / 15 / 19–24 / 26–32px | 辅助 / 小字 / 正文 / 区块标题 / 结论 / 三数字 |
| 点睛样式 | 区块标题下的 1px 横线 + 三数字栏间的垂直压线 | 不出现齿孔、邮戳、胶带等道具 |
| 动效 | 入场 rise 0.42s / 行内展开 0.2s / 悬停只变底色与描边，不上浮 | 尊重 prefers-reduced-motion |
| 配图风格 | 无 | 业务工具不配装饰图 |

### 间距

- 容器 `max-w-[1120px]`，水平内边距 16px（md 32px）。
- 区块间距 24–28px；纸面内边距 16px（md 28px）；三数字栏内边距 12–20px。
- 表格单元格纵向 10–12px；内容不贴纸面边缘。

### 页面实现约束

- 信息层级围绕小白看事实：先看到「收了多少、转出多少、还剩多少」，再看到一句结论，需要时往下看流水。首屏顺序固定为：地址行（地址 + 地址类型徽标 + 生成时间）→ 三个大数字 → headline 与 reasons → 逐笔明细表格；月度汇总排在明细之后，口径与限制说明收在最末。不许把三数字放进折叠区，不许退回「统计卡 + 表格」的通用后台结构。
- 大屏三数字并排成三栏、栏间竖向压线；375 宽改为三行右对齐（标签在左、数字在右），保证 18 位小数的 ETH 金额不被截断或逐字折行。三个数字首屏必须能看全，任何屏宽都不滚动也能看到。
- 整页只有一张纸：外框 `.sheet`（1px 描边、6px 圆角、无投影），区块之间用 1px 细线（`.rule`）分隔；明细与月度是真 `<table>`，行与行之间只有细横线，禁止每行套圆角卡片、禁止并排的空白指标卡。
- headline 用 19–24px 墨色，信息不足时用中性灰；不使用绿/橙/红风险色，不显示置信度百分比。字段缺失、`null`、算不出、非法枚举一律按 `unknown` 样式与事实文案展示，禁止出现空白、`NaN`、`undefined`、`null`。
- headline 区块下方固定展示「仅陈述链上已发生的事实，不代表风险判断，也不构成投资建议。」；该句为产品指定的固定说明，不参与禁用词扫描。
- 不再使用米色、牛皮纸、橙色顶栏、橙色徽章、粗描边卡片、票据齿孔（`.receipt-edge`）与纸张网格（`.paper-grid`）；不套任何现成后台模板或组件库默认皮相。
- BTC 在「地址余额」这一栏下方以小字显示 `参考估值 US$ x · ¥ y`；价格为空时不占位、不显示 0。ETH / TRON / Solana 该位置留空或显示余额来源（Routescan / TronGrid / Solana 公共 RPC）。
- 首页搜索框上方链选择由 `GET /api/chain/config` 驱动，默认选第一个可用链；每个链是独立的方角细边框按钮（4px 圆角），选中态为暗橙实底白字，未选中为纸面白底细边，换行时不出现容器灰底；链图标用内联 SVG，不引外网图标库；前端不硬编码链名、地址格式、占位和未开放文案。未开放链提交查询后显示后端返回的明确未开放错误，不展示空账单、不报错、不空白；输入其他链能识别的地址前缀时按配置自动切换。
- 明细在所有屏宽都用表格，不在移动端退回卡片列表：`sm` 以下隐藏费用与状态列，状态徽标并到方向格内，时间列固定 92px 且不换行；金额、日期、哈希一律 `.tnum`。每行右侧的展开按钮打开该笔明细（细线分隔的内嵌区，不是卡片）。
- 颜色、字体、圆角只用 `tailwind-theme.css` 变量与 `index.css` 全局类，禁止写死色值；状态色用 `--status-income` / `--status-expense` / `--status-pending` / `--status-self`，且只用于语义，不做装饰。
- 纸面统一用 `.sheet`（1px 描边 + 6px 圆角 + 无阴影），需要强调的小块用 `.surface-inset`（4px 圆角、`--muted` 底）；不叠加多层卡片边框，不用 `.surface-float` 之外的投影。
- 金额、日期、地址、哈希加 `.tnum`；页标题用 `.font-display`；金额按各链最小单位换算展示：BTC / ETH 8 位，TRON 6 位，Solana 9 位。
- BTC 系统奖励和 RBF 用文字徽标（「系统奖励」「可被替换」）加一句白话，不只靠颜色；coinbase 不显示成普通「收入」。
- ETH 失败交易用文字徽标（「交易失败」）加一句白话，转账金额不显示成已到账；gas 由谁支付要在金额旁标清。
- TRON / Solana 失败交易同样用文字徽标（「交易失败」）加一句「转账失败，只扣费用」；TRON 费用列写「手续费」，Solana 写「费用」，不出现 gas 字样。
- TRON / Solana 的合约/代币转账行用「合约/代币」徽标，金额列显示为未纳入，不显示成 0 或编造金额；如果本地址支付了费用，费用列照实展示。
- 悬停：卡片 / 按钮至少变化两样（底色、阴影、轻微上浮），表格行只加深底色；选中态比悬停更明确。
- 名词注解：虚线下划线 + `cursor-help`，点击用 Popover 说明，不跳出当前页；只放在账单页字段旁，不堆独立术语页。
- 所有异步区块 loading 用同构 Skeleton，禁止「加载中…」纯文本；错误态给可重试入口。
- 公开接口限制（BTC 通常最多 50 笔已确认 + 50 笔待打包，不含铭文/BRC-20/Runes 代币余额；ETH 通常最多 50 笔普通交易，不含 ERC-20 / NFT / 合约内部转账；TRON 通常最多 50 笔已确认交易，不含 TRC-20 / TRC-10 代币余额；Solana 通常最多 50 笔已确认交易，不含 SPL 代币余额）必须在首页与账单页如实标注；只有上游统计总数超过本次返回条数时才提示还有更早记录。账单末尾的限制说明处固定注明：基于最近一批可见记录（约最近 50 笔），不等于完整历史，规则只陈述链上特征、不做身份定性。
- 文案只描述事实：不写「被盗 / 跑路 / 洗钱」等定性，不荐币、不带单。

### 后台数据与鉴权

- BTC 查询记录写入 `btc_query_record`，字段为地址、是否成功、累计收到/发出（聪）、交易笔数、掩码 IP、查询时间；写入失败只记日志，不影响前台账单响应。失败记录在表格与导出 CSV 中的累计收付、交易笔数显示为「—」，不写成 0。ETH 查询不写查询记录。
- 管理员账号存 `btc_admin_account`（scrypt 哈希、`must_change_password`），会话存 `btc_admin_session`（只存 token SHA-256 哈希，12 小时过期，带掩码 IP 与最后活动时间），登录失败计数存 `admin_login_attempt`（用户名 / IP 双维度），审计存 `admin_audit_log`，配置存 `admin_config`。账号口令不在代码与文档中保存，初始账号由 DDL 初始化。
- 配置中心三类键（`chains.availability` / `verdict.thresholds` / `copy.factual`）存 `admin_config`，`AppConfigService` 带 3 秒缓存，写入后立即失效缓存，账单与 verdict 读取实时配置；行缺失或读取异常回落到 `app-config.defaults.ts` 的默认值，不阻断账单。
- 后台页面：统计概览、查询记录（含 IP 列）、配置中心、审计日志、会话管理、修改口令；初始口令未改时只能进修改口令页。
- 后台不做注册、找回口令、多角色权限；管理员入口只有 `/admin/login`，登录后进入 `/admin` 与 `/admin/records`。
- 应用是公开访问，后台登录不依赖平台登录；`anon` 角色保留账号、会话与查询记录的读取策略，仅供服务端后台接口使用，HTTP 层仍由 `AdminSessionGuard` 拦截。不要改成只允许 `authenticated`，否则匿名管理员无法用口令登录。
- 后台表（`btc_admin_account`、`btc_admin_session`、`btc_query_record`、`admin_login_attempt`、`admin_audit_log`、`admin_config`）必须同时具备 `anon` 与 `authenticated` 策略：只给 `anon` 时，带平台登录身份的请求读不到失败计数、写不进审计（`42501` 被 catch 吞掉），锁定与审计会静默失效。新增后台表时两条策略一起建。

### 配图清单

无。
