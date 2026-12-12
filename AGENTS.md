# 链上账单工具

## 应用概览

输入 BTC、ETH、TRON、Solana 或 GRAM（TON）主网地址，服务端通过公开链上接口拉取记录，前端把流水翻译成小白能看懂的账单：对账抬头（本批到账 / 本批扣款 / 地址余额三个大数字 + 一句 headline）、月度汇总（笔数 / 收入 / 支出 / 自转 / 费用 / 净额）、逐笔明细（方向 / 金额 / 手续费或费用 / 确认状态 / 交易哈希，可展开看地址），并生成可复制、可导出 CSV 的账单文档。

- 只客观呈现链上已发生的事实，不做身份定性，不荐币。
- 账单页首屏是一张对账单票据，自上而下固定四段：地址行（地址 + 地址类型徽标 + 账单生成时间）→ 三个大数字（本批到账 / 本批扣款 / 地址余额）→ headline 结论与两三条事实理由 → 逐笔明细表格；月度汇总排在明细表之后，口径与限制说明收在最末。首屏不折叠、不收进卡片，三个大数字任何屏宽都要首屏可见。
- BTC 金额内部统一用聪（sat）计算，展示时除以 1e8 换算 BTC；ETH 金额内部统一用 wei 字符串计算，展示时除以 1e18 换算 ETH；TRON 用 sun（6 位小数），Solana 用 lamports（9 位小数），均以最小单位字符串计算后格式化展示。
- 地址账单本身不持久化：地址在路由里，每次进入实时拉取，服务端带 60s 内存缓存。
- 账单可导出 PDF：服务端用 pdfkit 直接排版渲染（不靠浏览器/headless），中文用随包 Noto Sans CJK SC 子集字体嵌入，产物最多 3 页。
- 账单可生成只读分享链接：可选 24 小时 / 7 天 / 30 天有效期与访问次数上限（默认 100），库里只存 token 哈希；分享页复用同一份展示模型，只看不写，过期、用完或被撤销一律 404。
- 账单带指纹：服务端把链、地址、余额（最小单位）、三数字对应合计、月度汇总与逐笔明细按固定字段顺序、稳定键序规范化后算 SHA-256，输出 64 位 hex；账单页底部与 PDF 页脚展示前 16 位，页面可复制完整 64 位；`GET /api/v1/chain/:chain/address/:address/fingerprint?fingerprint=` 按同一口径复算并返回是否一致。生成时间、法币估值、来源、新鲜度、限制文案等易变字段一律不纳入。
- 首页链选择、输入框标签、地址格式说明、占位与未开放文案全部来自后端 `GET /api/chain/config`。当前 BTC、ETH、BSC、TRON、Solana、GRAM 均可查询；BSC 上游是 Etherscan 兼容接口，`BSC_BASE_URL` / `BSC_API_KEY` 未配置或上游不可用时按数据源不可用给兜底文案，不生成空账单。
- 后端按链适配器组织：BTC 适配器复用 Esplora 能力，ETH 适配器使用 Routescan，TRON 适配器使用 TronGrid，Solana 适配器使用公共 RPC，GRAM 适配器使用 TonCenter v3，BSC 适配器复用 ETH 的 EVM 口径走 Etherscan 兼容接口（baseURL 与 API key 只从环境变量读）；新增链改适配器与配置，不改页面结构。
- TRON / Solana / GRAM 共用一套通用账单页与组件，只统计原生主币；遇到合约/代币转账或程序调用，明细里标注「合约/代币转账，本版未纳入金额」，不把代币金额硬算成主币收付。
- 另有一套管理员后台（驾驶舱）：只看上游健康监控、改配置、管理分享链接、查审计日志与会话；前台查询不落库，不保存地址、查询时间与历史账单，也不导出查询名单。前台无需登录，后台需账号口令；连续 5 次口令错误锁定 15 分钟，初始口令未修改前只能进改密页。

## 已接入链共用账单口径

BTC、ETH、BSC、TRON、Solana、GRAM 使用同一套现金流口径；BSC 与 ETH 同属 EVM，共用余额 / 交易 / 失败判定 / gas / 月度 / 确认数实现。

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

净额按各笔实际净变化相加：`收入 + 特殊转入 − 支出 − 自转支付的费用`。BTC 对应 `incomeSat + coinbaseSat − expenseSat`；TRON / Solana / GRAM 对应 `incomeAtomic − expenseAtomic`，自转只留费用差额。GRAM 与 TRON / Solana 同为账号链，口径一致（内部按 nanogram 计），差异只在费用归属：TON 每笔交易都由本地址付网络费，因此费用与扣款覆盖全部交易行，包括纯入账行和合约/代币行。逐笔明细的 `netAtomic` 是每笔 `inflowAtomic − outflowAtomic` 的实际净变化，月度 `netAtomic` 为这些净变化之和。

## 链上事实结论卡（verdict）

- 纯本地规则，不接 AI；`GET /api/verdict?chain=btc|eth|tron|sol|gram&address=...` 复用链适配器已取的账单，不重新请求第三方。
- 只输出可核对的行为事实，不输出风险等级、置信度、身份判断或转账建议。
- 规则自上而下命中即止：接口失败 / 核心字段缺失 / 原生转账方向解析失败 → `unknown`；可见交易 0 笔 → `fresh_address`；收 ≥1 支 0 → `receiving_only`；支 ≥1 收 0 → `sending_only`；最近一笔 ≥180 天 → `long_idle`；最大单笔转入 ÷ 总收入 ≥ 0.8 → `concentrated_inflow`；其余 → `active_recent`。
- 集中转入只作为中性行为记录，headline 与 reasons 只写「最大单笔转入占总收入 X%」等客观比例，不出现可疑、风险、谨慎等定性词。
- `dataCompleteness` 只描述必填字段是否齐全：`字段齐全` 或 `缺 N 项字段`；统计方向、流入、流出、时间与余额字段的缺失项数量。
- `headline` ≤40 字、`reasons` ≤3 条，只包含进账/转出笔数、最近一笔时间、余额、最大单笔占比、未确认笔数等可核对事实。
- TRON / Solana / GRAM 只用原生主币转账参与判断，跳过 `isContractTransfer=true` 的合约/代币行；如果可见记录全是合约行，返回 `unknown`，不把代币活动硬算成主币收付。
- 地址非法仍抛 400；上游失败降级为 200 + `unknown`；BSC 与 ETH 同用 EVM 口径参与判断，symbol 为 BNB。
- 单元测试：`node --test server/modules/verdict/verdict.rules.spec.ts server/modules/verdict/verdict.copy.spec.ts`，覆盖全新、活跃、只收、只出、长期沉默、集中转入、字段缺失，并断言四类 fixture 与全项目可见文案不含禁用定性词。
- 其余纯逻辑单测：上游请求网关（熔断打开/故障注入/network/429/重试成功）、BTC 与 EVM 账单组装（方向/自转/coinbase/RBF/失败不计价值/月度归集/余额与截断标记）、TRON 金额解析与 hex 消息解码、SOL 系统指令识别与原生转账提取、GRAM 金额解析与普通/合约消息判定；链适配器与上游调用的集成路径需在可连库/可连上游的环境点验。

## BTC 区块浏览器（MVP）

独立的只读浏览器，挂在 `/api/v1/explorer/*` 与前端 `/explorer/*`，与账单模块（`server/modules/btc`、`bill-view`）完全分离，不落库、不自建索引器，只做 BTC。

- 数据源：公开 Esplora HTTP API，主 `https://mempool.space/api`、备 `https://blockstream.info/api`，由 `BTC_ESPLORA_PRIMARY_URL` / `BTC_ESPLORA_FALLBACK_URL` 覆盖；单次请求 8 秒超时（`EXPLORER_UPSTREAM_TIMEOUT_MS`），每源最多尝试 2 次、间隔 300ms，超时 / 网络错误 / 5xx 切备源，404 / 400 直接返回不切源。
- 缓存：`ExplorerClient` 内 Map 实现，上限 500 条，区块/交易/费率 45s、地址摘要 30s、地址交易 15s、tip 高度 15s；同 key 请求 single-flight 合并。
- 限流：`ExplorerRateLimitGuard` 复用滑窗限流，同 IP 每分钟 120 次（`EXPLORER_RATE_LIMIT_PER_MINUTE`），超限 429 + `Retry-After`。
- 搜索判别：纯数字→区块高度；64 位 hex→先 tx 后 block；合法 BTC 地址→地址；其他→400 人话错误。
- 地址交易分页用 `last_seen_txid` 游标（`nextCursor`），mempool 交易单独取，不用 offset。
- 前端 `client/src/pages/Explorer/*` 四页（首页 / 区块 / 交易 / 地址）复用现有 Tailwind 与 UI 组件、`http` 封装与 TanStack Query；每页有骨架屏、空态、错误态 + 重试，并在页头标明数据来自公开 Esplora、不是完整历史索引；顶栏导航「区块浏览器」为入口。

接口（`GET`，前缀 `/api/v1/explorer`）：

| 路径 | 返回 |
|---|---|
| `/search?q=` | `ExplorerSearchResult`（type / value / path / label） |
| `/blocks?cursor=` | `ExplorerBlockList`（最近 10 个区块 + `nextCursor`） |
| `/block/:hashOrHeight` | `ExplorerBlock`（含前/后区块与区块内前 25 笔交易） |
| `/tx/:txid` | `ExplorerTx`（确认数、RBF、手续费、vsize、输入输出与脚本类型） |
| `/address/:address` | `ExplorerAddressSummary`（余额 / 已收 / 已发 / 可见交易数 + 免责声明） |
| `/address/:address/txs?cursor=&limit=` | `ExplorerAddressTxs`（`nextCursor` / `hasMore`） |
| `/mempool/fees` | `ExplorerFeeSummary`（推荐费率与内存池规模） |

共享类型在 `shared/explorer.interface.ts`；后端原始响应类型、客户端、组装逻辑分别对应 `explorer.types.ts` / `explorer.client.ts` / `explorer.service.ts`。

## 技术架构

```
client/src/pages/Home/HomePage.tsx      首页容器：加载链配置，失败给重试
client/src/pages/Home/HomeContent.tsx    首页主体：六链选择、地址输入、自动认链、说明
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
client/src/components/bill/BillFreshnessNotice.tsx 缓存兜底提示（仅 freshness.stale 为 true 时出现）
client/src/hooks/useBillView.ts          统一账单查询 hook（60s staleTime，路由变化重新拉取）
client/src/api/btc/index.ts              前端链账单与链配置请求出口（/api/v1）
client/src/utils/btc.ts                  前端仅保留的 BTC 展示格式化与地址校验重导出
server/modules/bill-view/                v1 展示模型：视图服务、逐笔构建器、服务端格式化、账单指纹、v1 控制器与旧接口兼容转发
server/modules/btc/                     BTC 账单与 BtcChainAdapter（双节点备用），查询记录不落库
server/modules/evm/                     EVM 通用账单服务（余额 / 交易 / 链顶 / 失败判定 / gas / 月度）与链画像类型
server/modules/eth/                     ETH 账单薄包装、Routescan 客户端与 EthChainAdapter
server/modules/bsc/                     BSC 账单薄包装（chainid 56、apikey 参数、需 key）
server/modules/tron/                    TRON 账单服务、TronGrid 客户端与 TronChainAdapter
server/modules/solana/                  Solana 账单服务、RPC 客户端与 SolanaChainAdapter
server/modules/gram/                    GRAM（TON）账单服务、TonCenter v3 客户端与 GramChainAdapter
server/modules/upstream/               上游韧性层：健康统计与熔断、统一请求封装（8s 超时 + 一次退避重试 + 故障注入）、查询 trace 与结构化日志
server/common/utils/account-summary.ts  TRON / Solana 通用月度汇总
server/modules/chain/                  链适配器接口、BTC/ETH/BSC/TRON/Solana/GRAM 配置、注册表与 /api/chain 配置入口
server/modules/explorer/               BTC 区块浏览器：Esplora 主备客户端、搜索与视图组装、限流守卫、控制器
shared/explorer.interface.ts           浏览器对外 DTO（搜索 / 区块 / 交易 / 地址 / 费率）
client/src/pages/Explorer/             浏览器四页：首页、区块详情、交易详情、地址详情
client/src/api/explorer/index.ts       浏览器请求出口（/api/v1/explorer）
client/src/hooks/useExplorer.ts        浏览器 react-query hooks（含地址交易无限加载）
client/src/components/explorer/        浏览器共用版式、字段网格、交易表格与格式化server/modules/verdict/                结论规则配置、纯规则引擎、账单→规则输入映射、单测；接口复用 BillViewService
server/modules/bill-pdf/               账单 PDF：内容守卫（禁用词）、版式层、渲染器、服务、控制器
server/modules/share/                  账单只读分享：生成带哈希与有效期/次数上限的链接、按 token 原子计数并复用 BillViewService 取数
client/src/pages/Share/ShareBillPage.tsx 只读分享页：无查询框、无后台入口、无写操作，页面挂 noindex
client/src/components/bill/BillShareDialog.tsx 分享入口弹窗（有效期档位 + 次数上限 + 一次性链接）
client/src/components/bill/BillFingerprint.tsx 账单指纹行：前 16 位明文 + 复制完整 64 位
client/src/components/bill/BillPaper.tsx  账单纸面：账单页与分享页共用的版式
server/assets/fonts/NotoSansCJKsc-Regular.otf  PDF 用中文字体（OFL，随 dist/server/assets 打包）
server/modules/app-config/             配置中心：链开关 / 口径阈值 / 文案模板存库、3s 缓存热生效、缺失回落默认值、改动写审计
server/modules/admin-audit/            审计日志写入与分页查询（登录成功 / 登录失败 / 导出 / 配置修改 / 强制下线）
server/modules/admin/                  后台控制器：上游健康快照与本地故障注入（仅非生产）
server/modules/monitoring/             监控告警：逐源指标汇总、阈值状态机、企微/SMTP 推送、只读指标接口
server/common/counter/counter.service.ts  通用事件计数服务：限流、API key 分钟配额、本站 429、登录锁定、上游样本/429 落 Postgres `counter_event` 表，按 namespace+bucket_key+时间窗聚合，重启不清零、多实例共用
server/common/utils/client-ip.ts       取客户端 IP 与掩码成 1.2.x.x
server/common/config/env.ts            dev / prod 统一配置：日志级别、调试开关、限流阈值、SITE_BASE_URL、后台子域与 Cookie 域
server/common/host-routing/host-isolation.ts    按 Host 头分流：主站域的后台页面与后台接口一律 404
server/common/host-routing/cookie-isolation-check.ts 主站页面注入的 Cookie 隔离自检脚本
server/common/guards/bill-rate-limit.guard.ts 前台账单查询限流守卫（计数落库，429 + Retry-After + 人话提示）
server/modules/site/                   robots.txt 与 sitemap.xml 生成（域名取 SITE_BASE_URL）
client/src/pages/Legal/                隐私政策 / 服务条款 / 免责声明三页（共用 LegalDocument 排版）
shared/api.interface.ts                 前后端共享类型与固定取值
shared/eth-address.ts                   ETH 地址校验
shared/base58.ts                        base58 编解码
shared/tron-address.ts                  TRON 地址校验与 41 开头 hex 归一化
shared/solana-address.ts                Solana 32 字节 base58 公钥校验
shared/ton-address.ts                   TON / GRAM 地址校验（友好 EQ/UQ + 0:hex 原始 + CRC16）
client/src/pages/Admin/                 后台登录、健康概览、分享/配置/审计/会话
client/src/pages/NotFound/NotFound.tsx  应用自有 404 页
client/src/pages/Admin/AdminConfigPage.tsx / AdminConfigPanels.tsx 配置中心：链开关、口径阈值、文案模板三块独立保存
client/src/pages/Admin/AdminAuditPage.tsx     审计日志：按动作 / 账号 / 日期筛选，20 条分页
client/src/pages/Admin/AdminSessionsPage.tsx 会话管理：列出有效会话，可强制下线
client/src/pages/Admin/AdminPasswordPage.tsx 修改口令（初始口令未改时唯一可达页面）
server/business.module.ts                业务模块清单与全局过滤器（纯 NestJS 装配，零平台包）
server/app.selfhost.module.ts            唯一根模块：只装载业务模块
server/modules/share/share-admin.controller.ts 后台分享管理：列表与手动撤销（Bearer 会话守卫）
client/src/pages/Admin/AdminSharesPage.tsx 后台分享管理页：状态统计、撤销确认、骨架屏
client/src/pages/Admin/AdminApiKeysPage.tsx  API key 管理：列表（脱敏前缀/末位）、签发一次性明文、配额编辑、吊销
client/src/components/admin/            后台布局、会话守卫、图表、筛选与记录表格
client/src/api/admin/                   后台请求出口（Bearer token 注入、401 清 token 并触发会话过期事件）
client/src/api/admin/token.ts           admin token 的 localStorage 读写
server/modules/api-key/                 API key 签发 / 吊销 / 配额计量：service、guard、管理端控制器、DTO
server/common/utils/bearer-token.ts     从 Authorization: Bearer 与备用头读取 token
client/src/hooks/useAdmin.ts            后台会话、登录、统计、记录与导出 hooks
```

- BTC 数据源：`https://mempool.space/api` 优先，失败自动切换 `https://blockstream.info/api`，每个请求 10s 超时；链顶高度取 `/blocks/tip/height`，失败时用本批交易最高块高兜底。
- ETH 数据源：`https://api.routescan.io/v2/network/mainnet/evm/1/etherscan/api`，免 key；余额走 `module=account&action=balance`，交易走 `module=account&action=txlist&sort=desc&offset=51`，链顶走 `module=proxy&action=eth_blockNumber`。每个请求 10s 超时，服务端缓存 60s；429 或 5xx 退避重试 2 次，最终失败抛 503，不返回空账单。
- TRON 数据源：`https://api.trongrid.io`（TronGrid，免 key）；余额走 `/v1/accounts/{address}`，交易走 `/v1/accounts/{address}/transactions?only_confirmed=true&limit=50&order_by=block_timestamp,desc`，链顶走 `POST /wallet/getnowblock`。单请求 45s 超时，服务端缓存 60s；429 或 5xx 退避重试 2 次；HTTP 200 但 `success=false` / `Error` 也存在时按上游失败抛 503。
- Solana 数据源：`https://solana-rpc.publicnode.com`（公共 RPC，免 key）；`getBalance` 取余额，`getSignaturesForAddress(limit=51)` 取签名，再逐笔 `getTransaction`（必须带 `maxSupportedTransactionVersion: 1`）。并发读取 5 笔，单请求 30s 超时，服务端缓存 60s；429 或 5xx 退避重试 2 次，最终失败抛 503，不返回空账单。
- GRAM 数据源：TonCenter v3（`https://toncenter.com/api/v3`，免 key，无 key 约 1 RPS）；余额走 `/accountStates?address=0:hex`，交易走 `/transactions?account=0:hex&limit=51`（含 `in_msg` / `out_msgs` / `total_fees` / `description`），确认数用 `/masterchainInfo` 最新主链 seqno，取不到时用本批最高块高兜底。服务端缓存 60 秒，429 或 5xx 退避重试 2 次，最终失败抛 503，不返回空账单。
- BTC 法币估值：BTC/USD 取 `https://mempool.space/api/v1/prices`，USD/CNY 取 `https://open.er-api.com/v6/latest/USD`，均免 key、公开可访问；服务端缓存 60s，失败结果缓存 30s 避免连续打外部接口；价格失败只隐藏估值，不影响账单响应。ETH 主币暂不做法币估值。
- 代币法币估值：稳定币（USDT / USDC / DAI / BUSD / TUSD 等白名单）按 1 USD 参考，再经共享 `FiatRateService`（`server/common/fiat/`）取 USD/CNY 汇率折人民币；非稳定币美元估值留空，人民币不得用汇率反推；汇率取不到（`null` / 非正数）时人民币一并留空，只隐藏估值、不影响代币流水。汇率源可用 `FIAT_FX_URL` 覆盖，默认 `open.er-api.com`。
- 三链代币上游现状（2026-12-12 更新；取不到时 `tokenFlow` 标 `unavailable`，不许显示 0 冒充没代币，空态与不可用必须分开）：
  - **TRON TRC-20（已接通，tronscanapi 免 key）**：余额走 `GET /api/account?address={T地址}`，`trc20token_balances[]` 自带 `tokenId / tokenName / tokenAbbr / tokenDecimal / balance`；流水走 `GET /api/token_trc20/transfers?limit=50&start=0&relatedAddress={T地址}`，`token_transfers[]` 含 `transaction_id / status / block_ts(毫秒) / from_address / to_address / quant / contract_address / contractRet / revert / event_type / approval_amount / tokenInfo`。归类：`contractRet !== 'SUCCESS'`、`revert === true`、`status !== 0` 任一命中归 `failed`；`event_type === 'Approval'` 或带出非零 `approval_amount` 归 `approve`；收款归 `in`、付款归 `out`。base58 地址区分大小写，持仓与流水地址必须原样保留，不能强转小写。失败根因走 `GET /api/transaction-info?hash={hash}`，取 `contractRet / revert / resMessage / trigger_info.method / trigger_info.parameter(_to,_value) / contractData.data`。
  - **SOL SPL（待 Helius key）**：方法 `getTokenAccountsByOwner` + `jsonParsed`；免费公共节点（publicnode / mainnet-beta / alchemy demo / ankr）全被挡。`SOL_TOKEN_RPC_URL` 填带 api-key 的完整 RPC 地址后再接；key 到位前该源返回 unavailable，不冒充 0。
  - **TON Jetton（待 TonCenter key）**：v3 `getJettonWallets` / `getJettonTransfers`；`GRAM_TOKEN_API_KEY` 为免费 key，接入前返回 unavailable。
  - **代币失败根因（已接通，三态口径与主币一致：onchain / unavailable / heuristic）**：
    - EVM（ETH/BSC）：代币流水上游不带 `input`，按哈希经 JSON-RPC `eth_getTransactionByHash` + `eth_getTransactionReceipt` 补取交易详情（calldata / from / to / gas / gasUsed），`decodeEvmTokenCall` 解 transfer(`0xa9059cbb`) / transferFrom(`0x23b872dd`) / approve(`0x095ea7b3`) 的收款方与金额；再复用主币 eth_call 重放与 revert 解码，并用当前可见余额对比判余额不足。交易详情、重放、余额任一取不到分别标 unavailable，不编原因；余额取不到传 null 标「余额未取到，按输入判断」。
    - TRON：`buildTronTokenFailure` 按 contractRet 三分类——`OUT_OF_ENERGY`→能量不足（质押 TRX / 调高 feeLimit）；`REVERT` 且 resMessage 解码非空→直接翻链上原文；`REVERT` 原文为空→按方法名推测并标「链上未给原因」；详情取不到标 unavailable。参数优先用 `trigger_info.parameter`，缺省回退流水字段，文案带具体金额与收款地址。
    - 口径边界：余额对比取 latest 可见余额，不等于失败当时块高余额（公共节点取不到历史块高余额）；拿不到的环节一律标 unavailable，禁止编金额、地址或 revert 字符串。
  - 健康可观测：TRON / SOL / TON 代币源在 `UPSTREAM_SOURCE_IDS` 单独注册为 `tron-token / sol-token / gram-token`，与主币上游分开统计样本数、成功率、429 与熔断态，失败在后台健康数据源维度单列，不许静默留空。
- BTC 状态字段：coinbase 用 `vin[].is_coinbase === true`；RBF 信号用未确认交易任一 `vin[].sequence < 0xfffffffe`；未确认只用 `status.confirmed === false`。Esplora 不返回"已被替换 / 被丢弃 / 冲突"字段，界面不猜测这些状态。
- ETH 状态字段：失败交易用 `isError === '1'` 或 `txreceipt_status === '0'` 判断；失败交易保留在明细里并标注，转账金额不计到账，但本地址支付的 gas 计入扣款。
- BTC 账单本身不持久化；前台查询不落库，不记录地址、查询时间、账单内容或收付明细，也不导出历史查询名单；各链查询都不写查询记录，不使用插件。防滥用调用次数走通用 `counter_event` 短期计数窗口，到期自动清理。
- 前端请求统一 `axiosForBackend`；错误文案读 `error.response?.data?.error?.message`（见 `client/src/api/btc/index.ts` 的 `getChainErrorMessage`）。

### 接口契约

完整字段、单位、空值与失败语义见工程根目录 `CONTRACT.md`；本文件只记架构约束。

`GET /api/v1/chain/config` → `ChainConfigList`：返回 btc / eth / bsc / tron / sol 的链 key、显示名、地址标签、地址格式说明、占位与未开放文案、是否可用、示例地址、自动识别前缀、账单路由模板和数据源名称/基址。前端所有链文案都从这里读取。

`GET /api/v1/chain/:chain/address/:address` → `ChainBillView`：唯一的账单接口，`chain` 取 `btc` / `eth` / `tron` / `sol` / `gram`，`bsc` 返回 503 `CHAIN_NOT_AVAILABLE`。返回已经翻译好的展示模型：`conclusion`（行为分类 / headline / reasons / 数据完整度）、`balance` 与 `fiatText`、`metrics`、`latest`、`monthly`（列定义 + 行 + 合计）、`txs` / `pendingTxs`（方向徽标、金额人话、费用、状态、失败原因 / 怎么办 / 原始证据、哈希、时间、区块与确认数、是否待打包、是否特殊转入）、`limits`、`scopeNote`、`document`、`freshness`（`stale` / `cacheAgeSeconds` / `staleText`）。带 `?refresh=1` 绕过 60 秒新鲜缓存，但仍允许上游失败时回退过期缓存。
- 上游最终失败且存在 30 分钟内缓存时，接口仍返回 200，`freshness.stale=true` 并给出「数据为 X 分钟前缓存的一份，数据源暂时不可用，稍后会自动重试」；无可用缓存才 503，文案为「<链名>数据服务暂时不可用，请稍后重试」，不出现技术栈名与 HTTP 状态码。

- `GET /api/v1/chain/:chain/address/:address/fingerprint?fingerprint=<64 位 hex>` → `BillFingerprintCheck`（`{ chain, address, expected, fingerprint, fingerprintShort, match }`）：按账单指纹同一口径复算并比对，挂同一 `BillRateLimitGuard`；指纹不是 64 位十六进制返回 400，地址非法沿用现有 400 口径。旧 `/api/chain/...` 路径同样可用。

- `POST /api/v1/shares` → `CreateBillShareResult`：`{ chain, address, expiresInHours(24|168|720), maxViews? }`，返回 32 位 URL 安全 token 与站内路径 `sharePath`，明文 token 只返回这一次；挂同一 `BillRateLimitGuard`（按请求体链/地址计数）。
- `GET /api/v1/shares/:token` → `BillShareView`：`{ view: ChainBillView, share: { expiresAtText, maxViews, viewCount, remainingViews } }`；每次打开计数 +1，过期/用完/撤销返回 404 + 「这个分享链接已过期或已被用完」，不带账单内容；响应头 `X-Robots-Tag: noindex` 与 `Cache-Control: no-store`。

- `GET /api/v1/chain/:chain/address/:address/bill.pdf` → PDF 文件：只读同一份 `ChainBillView` 排版，禁止重新计算金额 / 笔数 / 月度 / 方向；响应头 `X-Bill-Pdf-Pages`（页数）、`X-Bill-Pdf-Truncated`（是否因 3 页上限截断）；地址非法沿用 400、BSC 未配 key 或上游不可用沿用 503，禁用词命中返回 503 + 「这份账单里有不适合导出的措辞…」；`refresh=1` 语义与账单接口一致；挂同一 `BillRateLimitGuard`。
- 旧 `GET /api/chain/:chain/address/:address/bill.pdf` 同样可用；旧 `GET /api/chain/:chain/address/:address` 兼容转发同一 `ChainBillView`；旧 `GET /api/chain/config` 与 v1 同数据。
- `GET /api/verdict` 保留兼容，复用 `BillViewService` 从展示模型提取结论；上游失败返回 200 + unknown，非法地址仍 400。
- 错误模型统一为 `{ error: { code, message, httpStatus, details?, ... } }`：非法地址 400 `BAD_REQUEST`，未配 key / 上游不可用 503 `CHAIN_NOT_AVAILABLE`（只给数据源不可用人话文案），上游最终失败 503 `SERVICE_UNAVAILABLE`，前台限流超限 429 `TOO_MANY_REQUESTS`（带 `Retry-After`），不返回空账单假装成功。

**对外 API key**：公开接口（账单、指纹、PDF、分享创建）挂 `ApiKeyGuard`，请求带 `Authorization: Bearer <key>`（或备用头 `X-Api-Key`）即按该 key 计量：每 key 有 `quotaPerMinute`（计数表滑动窗口，落 Postgres）与 `quotaTotal`（库内原子累加）；超任一配额返回 429 + 人话提示（分钟超额「这把 API key 每分钟最多调用 N 次，请 X 秒后再试。」、累计超额「…累计调用额度已用完，请联系管理员调整额度或签发新的 key」）；key 不存在返回 401「API key 无效」、已吊销返回 401「这把 API key 已失效」。不带 key 的请求完全跳过 key 计量，继续走 `BillRateLimitGuard` 的 IP / 地址限流；带 key 的请求不占公开限流额度，两套计数互不抵扣。
- 前端只做纯格式化（币种小数位、日期、千分位、地址截断、单位展示）与 tone → 样式映射；方向判定、自转识别、月度汇总、失败原因翻译、结论文案一律在服务端，前端不得出现业务判定分支。

### 后台接口

所有后台接口统一前缀 `/api/admin/v1/`，旧路径 `/api/admin/...` 由同一控制器继承保留兼容，内部调同一服务。

- `POST /api/admin/v1/auth/login` → `{ token, session }`：账号口令登录，返回会话 token（明文只此一次，库里只存 SHA-256 哈希）；`GET /api/admin/v1/auth/session` 回读登录态（含 `mustChangePassword`）；`POST /api/admin/v1/auth/logout` 退出；`POST /api/admin/v1/auth/password` 修改口令（校验旧口令，scrypt 重算哈希，成功后删除全部旧会话并换发新 token，旧 token 立即失效）。
- 后台鉴权载体是 `Authorization: Bearer <session token>`（备用头 `X-Admin-Token`，用于 Authorization 头受限/被占用的场景），不再使用网页 Cookie；前端把 token 存 localStorage，由请求拦截器带在两个头上，遇到 401 清 token 并跳登录页。
- 分享链接管理：`GET /api/admin/v1/shares` 列出分享链接（`code` 为 token 哈希前 8 位脱敏标识、`addressShort`、`expiresAt` / `expiresAtText`、`viewCount` / `maxViews` / `remainingViews`、`status`（`active` / `expired` / `used_up` / `revoked`）、`createdAt`，不含明文 token 与完整地址）；`PUT /api/admin/v1/shares/:id/revoke` 手动撤销（置 `revoked=true`），写 `share_revoke` 审计。鉴权沿用 `AdminSessionGuard`。
- API key 管理：`GET /api/admin/v1/api-keys` 列已签发 key（`name` / `maskedKey`（前缀…末四位）/ `quotaPerMinute`（默认 60）/ `quotaTotal`（默认 10000，0 表示不限）/ `usedTotal` / `lastUsedAt` / `revoked`，不含明文与哈希）；`POST /api/admin/v1/api-keys`（`{ name, quotaPerMinute?, quotaTotal? }`）签发并一次性返回明文 `key` 与 `item`；`PUT /api/admin/v1/api-keys/:id/revoke` 吊销。签发与吊销各写一条 `api_key_create` / `api_key_revoke` 审计。
- 登录失败锁定：`admin_login_attempt` 按用户名与 IP 两个维度分别计数，任一维度累计 5 次锁定 15 分钟；锁定期内直接拒绝、不再比对口令；错误提示统一为「账号或口令不正确」，不区分账号是否存在；登录成功清零该用户与 IP 的失败计数。
- 初始口令强制修改：账号带 `must_change_password`，未改密前除 `session` / `password` / `logout` 外的后台接口返回 403 `FORBIDDEN`（提示先改初始口令），前端 `AdminGuard` 同时重定向到 `/admin/password`。
- 审计：`GET /api/admin/v1/audit`（`page` / `pageSize` ≤100 / `action` / `actor` / `from` / `to`）分页查询，动作取 `login_success` / `login_failed` / `export` / `config_change` / `session_revoke` / `share_revoke` / `api_key_create` / `api_key_revoke` / `alert_triggered` / `alert_recovered`，每条含时间、账号、掩码 IP、摘要。
- 配置中心：`GET /api/admin/v1/config` 返回 `chains` / `thresholds` / `copy` / `updatedAt` / `updatedBy` 快照；`PUT /api/admin/v1/config/:key`（key 取 `chains.availability` / `verdict.thresholds` / `copy.factual`）整块替换并写 `config_change` 审计。
- 会话管理：`GET /api/admin/v1/sessions` 列出未过期会话（账号、创建时间、最后活动、掩码 IP、是否当前）；`PUT /api/admin/v1/sessions/:id/revoke` 删除该会话 token 哈希并写 `session_revoke` 审计。
- 按隐私口径不再留存查询记录：`GET /api/admin/v1/stats` 返回全零/空数组（不提供查询量、地址数、热门地址、最近记录与趋势）；`GET /api/admin/v1/records` 与 `GET /api/admin/v1/records/export` 返回空列表，不导出任何地址历史。端点保留仅为兼容旧前端，新前端不调用。
- `GET /api/admin/v1/upstream/health` → `UpstreamHealthSnapshot`：四个上游源（BTC 主/备、ETH、TRON、SOL）近 60 分钟样本的成功率、平均耗时、连续失败数、熔断状态（`closed` / `open` / `half-open`）、剩余冷却秒数、最近错误摘要与 `faultInjected`。
- `POST /api/admin/v1/upstream/fault`（`{ sourceId, down }`）：本地故障演练开关，仅 `NODE_ENV !== 'production'` 可用（生产返回 403），非法源返回 400。
- 全部后台接口统一走 `AdminSessionGuard`，从 `Authorization: Bearer` / `X-Admin-Token` 解析会话 token 并比对库内哈希，无有效会话返回 401；无效登录同样返回 401。后台请求遇到 401 时前端清 token 并派发会话过期事件，自动回到登录页。
- 后台会话与公开站网页 Cookie 完全分离：后台不写任何 Cookie，公开站 Cookie 也换不到后台会话；H5 / 小程序嵌入场景下公开首页不依赖后台 token 或 Cookie 即可打开。

### 上游抗故障与健康监控

全部上游请求统一经 `server/modules/upstream/upstream-request.service.ts`，各链 service 不再自建超时与重试。

- 源 id：`btc-primary`（mempool.space）、`btc-backup`（blockstream.info）、`eth`（Routescan）、`bsc`（Etherscan 兼容接口，`chainid=56`，需 `BSC_API_KEY`）、`tron`（TronGrid）、`sol`（publicnode）、`gram`（TonCenter v3）；BTC 仍按主备顺序，两个源都失败才算失败。
- 超时：单次请求 8 秒，超时按失败处理。
- 重试：失败后指数退避重试一次（400ms），两次都失败才算该源失败；只对网络错误、429、5xx 重试，其它 4xx 不重试。
- 熔断：同一源连续失败 5 次后熔断 60 秒，期间不再发请求（有缓存走缓存、无缓存走降级文案）；60 秒后允许一次半开探测，成功关闭熔断并记 `upstream.circuit_recover`，失败重新计时并记 `upstream.circuit_probe_failed`。
- 缓存：新鲜 TTL 60 秒；条目保留到写入后 30 分钟，上游最终失败时回退这份旧账单并标 `stale` / `cacheAgeSeconds`，到 `ChainBillView.freshness`。
- 结构化日志：每次账单查询一条 `bill.query`，字段为 `traceId` / `chain` / `addressMask`（前 6 后 4）/ `durationMs` / `cacheHit` / `stale` / `upstreamStatus` / `upstreamCalls`；熔断打开、恢复、探测失败、重试、故障注入开关各记一条。结构化日志不写完整地址与 IP（平台 HTTP 访问日志仍会记录请求 URL，属框架中间件）。
- 健康统计：样本成功率、P95 耗时、上游 429 落 Postgres `counter_event` 计数表（窗口 60 分钟，重启不清零、多实例共用）；熔断连续失败计数、熔断时间戳、半开探测占位等实时并发状态保留在进程内存，跨实例不共享。
- 本地故障演练：后台 `POST /api/admin/v1/upstream/fault` 打开某源后，该源请求在发出前直接按失败计，用于验证缓存兜底、降级文案与后台变红；生产环境不开放。
- 后台概览「上游健康」块 30 秒自动刷新，正常绿 / 熔断红 / 半开琥珀，颜色取自 `--status-up` / `--status-down` / `--status-warn`。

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

- 地址校验：`0x` 开头 + 40 位十六进制，共 42 位；进入账单页前统一为小写。含大写字母时按 EIP-55 用 keccak256 复核大小写校验位，对不上返回 400 人话提示；全小写 / 全大写不强制 checksum。ETH 与 BSC 共用同一套校验（`shared/eth-address.ts`）。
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
- 标准自定义错误（Solidity 0.8+ / OpenZeppelin v5）按 4 字节选择器归类：`ERC20InsufficientBalance`（`0xe450d38c`）→余额不足，`ERC20InsufficientAllowance`（`0xfb8f41b2`）→授权不足，`ERC20InvalidReceiver`/`InvalidSender`/`InvalidSpender`（`0xec442f05`/`0x96c6fd1e`/`0x94280d62`）→受限地址。这类回退不带 Error(string) 字符串，参数（余额/额度/所需数量）不解码，只保留选择器作证据；其余非标准选择器仍归 unknown。
- `monthlySummaries` 按 `Asia/Shanghai` 归月；`txCount` 只算成功交易，`failedCount` 单列失败笔数。`incomeWei` 只含他人普通转入；`specialInflowWei` / `specialInflowCount` 单列带合约方法调用的成功转入（接口不提供空投标记）；`expenseWei` 是本地址转给他人的实际扣款（含本地址 gas，不含自转本金）；`selfWei` / `selfCount` 单列自转本金；`gasFeeWei` 汇总本地址支付的全部 gas（含自转与失败交易）；`netWei` 按每笔 `netWei` 相加，自转只体现 gas 支出。
- ETH 账单文本与 CSV 由 `eth-bill-document.ts` 生成：文本按「每月收付 → 逐笔明细」组织；CSV 含月度汇总、合计、明细和账单信息行。
- 名词注解覆盖：ETH、wei、gas 费、交易失败、ETH 地址；不把 BTC 特有的聪 / UTXO / RBF / coinbase 概念带进 ETH 页面。

### BSC 业务规则

- 上游：Etherscan 兼容接口，`BSC_BASE_URL`（缺省 `https://api.etherscan.io/v2/api`）与 `BSC_API_KEY` 全部来自环境变量；每次请求固定带 `chainid=56`，有 key 时由 axios `params` 拼 `apikey=`，key 不进仓库、不进日志、不进审计摘要。
- 口径与 ETH 完全一致（余额 wei、最近 50 笔普通交易、`isError` / `txreceipt_status` 判失败、方向 in/out/self、gas 计入本地址扣款、月度按北京时间、确认数用链顶块高），实现集中在 `server/modules/evm/evm-bill.service.ts`，ETH / BSC 只做薄包装，不再各写一套。
- 地址校验：`0x` + 40 位十六进制 + EIP-55 大小写校验位（与 ETH 同一规则，报错文案按链显示 BSC）；符号 BNB，浏览器模板 `https://bscscan.com/tx/{hash}`，账单文档标题「BNB 链上账单」。
- 未配 `BSC_API_KEY` 或上游不可用时：有 30 分钟内缓存回退 200 + `freshness.stale`，无缓存 503「币安链数据服务暂时不可用，请稍后重试」，不返回空账单；BSC 失败不影响既有五链。

### GRAM（TON）业务规则

- 单位：1 GRAM = 1,000,000,000 nanogram（原 nanoTON），内部按 nanogram 的 BigInt 计算，展示除以 1e9 保留 9 位。
- 地址校验：友好格式 `EQ` / `UQ` 开头、48 位 base64url（含 CRC16 校验），也接受 `0:` / `-1:` 开头的 66 位原始地址；与 TonCenter 比较时统一用原始 `workchain:hex`。校验位不对、长度不对都抛 400 并给出人话原因，不发空账单。
- 交易模型：一笔 transaction 可含 1 条入站消息和多条出站消息。收入 = 入站消息来自他人转入本地址；支出 = 出站消息本地址转给别人；两向同时出现为 `self` 自转，本金不重复计收付，只留费用。
- 费用：`total_fees` 归本地址（`feeBearer=self`），包括入账交易的 compute / storage 费，因此扣款与费用覆盖全部行；扣款提示写「N 笔有扣款」，不写成「N 笔支出」。
- 合约/代币：opcode 非 0x0 的消息（Jetton、NFT、合约调用）标 `isContractTransfer=true`，金额列写「—」并标「合约/代币转账，金额未纳入」；本地址实际支付的费用仍计入扣款。
- 失败：`description.aborted === true` 或 `description.compute_ph.success === false` 记为失败；失败交易不计到账，费用照扣；失败原因只写退出码或「交易被中止」，接口不提供的原因不编造。
- 确认数 = 最新主链 seqno − 交易 `mc_block_seqno` + 1；`masterchainInfo` 不可用时用本批最高块高兜底，`tipLabel` 为「最新主区块」。
- 待打包：TonCenter v3 只返回已上链交易，本版不轮询待打包消息，页面不出现「待打包」行。

## 自建部署（去平台化）

应用已与平台框架解耦：运行时只走标准 Nest + 自建 PG，`nest-cli.json` 的 `entryFile` 指向 `main.selfhost`，dev 与构建都跑这一条链路。

- 启动：`server/main.selfhost.ts` 是唯一后端入口，标准 `NestFactory` + Express，负责 JSON body 限制、可选 CORS、`trust proxy`、同源静态托管 `dist/client`、SPA 兜底与请求日志。根模块：`server/business.module.ts` 只列业务模块与全局过滤器，`server/app.selfhost.module.ts` 直接装载它。旧平台骨架文件（`server/main.ts`、`server/app.module.ts`、`server/modules/view/`、`client/src/index.tsx`）已从仓库移除，运行链路不含任何平台包。
- 请求日志：`server/common/middleware/request-log.middleware.ts` 挂在 `main.selfhost.ts` 最前面，生成或沿用 `x-request-id` 并写回响应头；每条只记 `traceId` / `method` / 掩码后 `path`（含 query）/ `durationMs`，链上地址按前 6 后 4 掩码（`bc1qgd***vw97`），不记请求体与身份信息。
- 数据库：`server/database/db.module.ts` 提供全局 `DatabaseModule` 与 `APP_DB` token，连接串取 `DATABASE_URL`（缺失回落 `SUDA_DATABASE_URL`，便于沙箱调试）；表定义在 `server/database/tables.ts`，只保留 6 张业务表，不含平台复合类型。5 个 service 一律注入 `APP_DB`，不直接用平台 `PG_DATABASE`。
- 初始化：`server/database/init.ts` 的 DDL 全部 `IF NOT EXISTS`、可重复执行；`init.cli.ts` 供容器入口调用，用 `ADMIN_INITIAL_PASSWORD` 写入初始管理员（只存 scrypt 哈希）。三态文案分开：已创建 / 「账号已存在，保留原口令未改动」/「还没有初始账号，但未设置 ADMIN_INITIAL_PASSWORD，跳过创建，设置后重跑即可创建」，不覆盖已有口令。
- 前端：唯一入口是 `client/index.html` → `client/src/main.tsx`（`QueryClientProvider` + `BrowserRouter` + `ErrorBoundary`），唯一 Vite 配置是根 `vite.config.ts`（`root=client`、`base` 取 `VITE_BASE_PATH`/`CLIENT_BASE_PATH`、dev 代理 `/api` 与 `/app/<id>/api` 到 Nest、产物落 `dist/client`）。请求层 `client/src/utils/http.ts`（同源 axios，相对 `/api`）、日志 `client/src/utils/logger.ts`、表格 `client/src/components/ui/antd-table.ts` 都是本地实现。样式入口 `client/src/index.css` 自带 `@import 'tailwindcss'`，不依赖平台样式包。
- 上游基址：`BTC_PRIMARY_BASE_URL` / `BTC_BACKUP_BASE_URL` / `ETH_BASE_URL` / `TRON_BASE_URL` / `SOL_BASE_URL` / `GRAM_BASE_URL` 覆盖各源，未设置时用公开免 key 节点；代码里不写死。
- 部署包：`deploy/docker-compose.yml`（nginx + app + postgres + backup，数据卷 `pgdata` / `applogs` / `backups`）、`deploy/Dockerfile`、`deploy/entrypoint.sh`（先建表再起服务）、`deploy/nginx.conf`（80/443 反代）、`deploy/backup.sh`（每日 pg_dump + 保留 7 天）、根 `.env.development.example` 与 `.env.production.example` 两份环境模板；步骤与验证边界见根 `DEPLOY.md`。
- 静态目录可用 `CLIENT_DIST_DIR` 覆盖（默认在 `main.selfhost.ts` 旁按 `dist/client` 解析）。
- PDF 字体随构建产物走：`nest-cli.json` 的 `assets` 把 `server/assets/fonts/**/*` 复制到 `dist/server/assets/fonts`，`pdf-font.ts` 先按 `__dirname` 定位编译产物中的字体，源码态回落 `server/assets/fonts`，`BILL_PDF_FONT_PATH` 可覆盖；找不到字体直接抛错，不静默降级成系统字体。容器内不装中文字体也能出中文 PDF。

## 上线加固

- 后台独立子域：`ADMIN_BASE_URL`（缺省按 `admin.<SITE_BASE_URL host>` 推导，localhost/IP 不推导）配出来才启用 Host 隔离。启用后主站域（含 `www.`）访问 `/admin`、`/admin/*`、`/api/admin/*`、`/openapi/admin/*` 返回 404（接口回 JSON 错误体，页面回纯文本），不回前台壳；后台子域 `/` 302 到 `/admin/login`，其余路径正常。判定在 `createHostIsolationMiddleware`，注册于 `server/main.selfhost.ts` 控制器路由之前；未配置 `ADMIN_BASE_URL` 时不启用。
- 后台会话改为 Bearer token 后不再下发 Cookie，主站域天然拿不到后台凭证；`ADMIN_COOKIE_DOMAIN` / `ADMIN_COOKIE_ISOLATION` 相关逻辑保留兼容但已无会话 Cookie 可隔离，新增后台凭证一律走请求头，不要回退到 Cookie。
- 主站页面注入的 Cookie 自检脚本（`window.__ADMIN_COOKIE_ISOLATION__`）同样只在启用隔离时注入，用于确认主站读不到后台 Cookie。
- nginx 分两组 server：主站域 `MAIN_DOMAIN` + `www.`，后台子域 `ADMIN_DOMAIN`，都反代同一上游，域名由 `deploy/conf.d/default.conf.template` 渲染，隔离由应用按 Host 执行。
- 环境配置统一走 `server/common/config/env.ts`，不许在业务代码里直接读 `process.env.NODE_ENV` 做分支，也不写死阈值与域名。
- production 下：日志只输出 `log / warn / error`（debug、verbose 静默）；`DEBUG_ENDPOINTS_ENABLED` 被强制按 false 处理，故障注入接口 `POST /api/admin/v1/upstream/fault` 恒 403；异常响应不返回 `stack` / `cause`。
- 前台账单查询接口（v1 与旧兼容路径）挂 `BillRateLimitGuard`：同一 IP 每分钟 30 次、同一被查询地址每小时 20 次，超限 429 + `Retry-After` + 人话文案。阈值取 `RATE_LIMIT_IP_PER_MINUTE` / `RATE_LIMIT_ADDRESS_PER_HOUR`，`RATE_LIMIT_ENABLED=false` 可整体关闭。后台接口不挂此守卫。
- 限流计数落 Postgres `counter_event` 表，重启不清零、多副本共用同一计数；不做独立分布式限流组件。
- 站点根由 `SiteController` 提供 `robots.txt` 与 `sitemap.xml`：`/admin`、`/api/`、`/openapi/`、`/share/` Disallow，首页与 `/bill/` 允许；sitemap 只列首页与三个法律页，不含任何分享链接，域名取 `SITE_BASE_URL`，缺失时按请求 Host 推断。
- 分享表 `bill_share_link` 存 token 的 SHA-256 哈希（唯一）、链、地址、过期时间、次数上限、已访问次数与撤销标记；自建初始化 DDL 幂等，平台库策略同时覆盖 anon 与 authenticated（含 anon 的 INSERT / UPDATE，用于匿名生成与计数）。
- 自建入口的 SPA 兜底只接管不带扩展名、非 `/api` / `/openapi` 的 GET 请求，`robots.txt`、`sitemap.xml` 由服务端路由处理，页面路由（含 `/admin*`）回 `index.html`。
- 法律三页 `/privacy`、`/terms`、`/disclaimer` 入口在页脚；文案只做客观说明，免责声明与账单页固定免责句一致，不新增风险定性措辞。
- 备份：`deploy/backup.sh` 用 `pg_dump --format=custom` 写到 `backups` 卷，默认每 24 小时一次，删除早于 `BACKUP_RETENTION_DAYS`（默认 7）天的文件；备份失败只记日志，不删旧文件。DDL 保持 `IF NOT EXISTS` 幂等，重复执行不覆盖数据。

## 监控与告警

- 采集统计落 Postgres `counter_event` 计数表（限流、API key 分钟配额、本站 429、登录锁定、上游样本与 429），重启不清零、多副本共用；熔断连续失败计数、熔断时间戳、半开探测占位等实时并发状态保留在进程内存。上游侧成功率 / P95 / 上游 429 取自计数表窗口聚合；本站限流 429 与后台登录失败锁定取自同一张计数表（按 namespace + bucket_key 区分）。
- 统计口径：一次对外上游请求算一个样本，重试不重复计；上游 429 按每次尝试计；本站限流发生在选源之前，按链计数并只挂在该链主源（`btc-backup` 的 `site429Count` 为 `null`）。P95 为窗口内耗时升序第 `ceil(n×0.95)` 个，窗口由 `MONITOR_WINDOW_MINUTES`（默认 5，上限 60）控制。登录失败锁定只在跨过 5 次阈值那一次记一笔，来源是 `admin_login_attempt` 的用户名维度。
- 阈值判定：`MONITOR_EVAL_INTERVAL_SECONDS`（默认 30，最小 10）跑一轮；单源成功率低于 `MONITOR_SUCCESS_RATE_MIN`（默认 0.9，写 90 等价）、P95 高于 `MONITOR_P95_LATENCY_MS`（默认 3000）、熔断 `open` 任一命中即告警；窗口样本少于 `MONITOR_MIN_SAMPLES`（默认 5）时只判熔断，不判成功率与耗时。
- 防抖与恢复：按源维护状态机，只在 `ok → alerting` / `alerting → ok` 翻转时推送，同一异常不重复轰炸。恢复必须以「窗口内确有成功样本」为证据（`successCount > 0`）；样本过期或只剩失败时保持原状态，不假报恢复。
- 通道：企业微信群机器人 webhook（markdown 消息）与可选 SMTP 并行投递，参数全部来自环境变量，代码里没有任何默认地址、邮箱或口令；`ALERT_WECHAT_WEBHOOK_URL` 留空、SMTP 的 `HOST/FROM/TO` 不全即视为未配置并跳过。投递失败只记 `alert.wechat_failed` / `alert.smtp_failed` 警告，不抛错、不影响评估循环与账单请求。
- SMTP 客户端是手写的（`server/modules/monitoring/smtp-client.ts`，`node:net` / `node:tls`），支持 `implicit` / `starttls` / `none` 三种 TLS 模式、AUTH PLAIN 并回退 AUTH LOGIN，不做附件与 HTML 邮件。
- 留痕：每次翻转写一条 `admin_audit_log`（`alert_triggered` / `alert_recovered`，actor 固定 `monitor`，`ipMasked` 为 `-`），并打结构化日志 `alert.triggered` / `alert.recovered`，字段只有源 id、原因、窗口样本数、成功率、P95、熔断态、429 计数，不含完整地址与完整 IP。
- 只读接口：`GET /api/admin/v1/monitor/metrics`（`AdminSessionGuard`，`@AllowPendingPassword()` 允许初始口令未改时读取），返回各源指标、阈值、通道配置与最近投递结果、站点限流汇总、登录锁定计数、最近 20 条告警事件。
- 不阻塞主流程：定时器 `unref`、同轮评估单飞（上一轮未结束直接跳过）、通知与审计在评估循环之外异步执行；采集只读内存数组，不做额外 I/O。

## 设计规范

### 场景约束

- 产品定位：普通持币者在转账前查看地址的链上记录，用起来像一份干净、留白充足的地址记录回执，而不是区块浏览器或后台管理台。
- 应用类型：业务工具；判定理由：要核对数字与结论，但首屏先给三个数字与一句结论，完整流水在下方依次铺开。- 使用者与场合：普通持币者 / 需要核对一笔转账的人，在电脑或手机上临时使用，不是长时间盯盘的交易台。
- 视觉主角：账单页首屏那一段「三个大数字 + 一句 headline」的对账抬头。
- 信息密度：首屏中等，抬头只放三个数字与一句结论；往下是密而有序的表格，金额一律等宽数字。
- 页面结构：C 端无全局导航，轻量顶栏；后台使用独立顶栏与导航（健康概览 / 隐私说明 / 配置中心 / 审计日志 / 会话管理 / API key / 分享管理）。后台入口不在 C 端页面露出。
- 后台页面与 C 端共享同一套纸墨橙、字体、细线与小圆角；不做暗色后台。健康监控、配置、审计等卡片统一 `.sheet`、`p-5`（md `p-6`）。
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
- 账单页顶栏操作为「查看账单文档 / 导出 PDF / 导出 CSV / 分享 / 刷新」：导出 PDF 按钮下载中显示转圈并禁用，成功走 blob 下载，被截断时提示「只印到第 3 页」，失败读服务端错误文案；分享弹窗选有效期与次数上限，生成后链接只显示一次并提示立即复制。
- 只读分享页与账单页共用 `BillPaper` 版式，但不出现地址查询框、`/admin` 入口、刷新 / 导出 / 分享等操作入口，只展示地址、只读说明与账单纸面；页面挂 `<meta name="robots" content="noindex, nofollow">`，自建入口对 `/share/*` 的 HTML 响应加 `X-Robots-Tag: noindex`。
- 账单纸面最末一行固定展示账单指纹：前 16 位等宽小字 + 「复制完整指纹」按钮；不放进折叠区，不参与任何业务判定。
- 公开接口限制（BTC 通常最多 50 笔已确认 + 50 笔待打包，不含铭文/BRC-20/Runes 代币余额；ETH 通常最多 50 笔普通交易，不含 ERC-20 / NFT / 合约内部转账；TRON 通常最多 50 笔已确认交易，不含 TRC-20 / TRC-10 代币余额；Solana 通常最多 50 笔已确认交易，不含 SPL 代币余额）必须在首页与账单页如实标注；只有上游统计总数超过本次返回条数时才提示还有更早记录。账单末尾的限制说明处固定注明：基于最近一批可见记录（约最近 50 笔），不等于完整历史，规则只陈述链上特征、不做身份定性。
- 文案只描述事实：不写「被盗 / 跑路 / 洗钱」等定性，不荐币、不带单。

### 后台数据与鉴权

- 查询记录不落库：前台查询不写地址、成功与否、累计收付、笔数、掩码 IP 或查询时间；`btc_query_record` 表保留但已停用，不再有写入点。防滥用计数走 `counter_event` 短期窗口。
- 管理员账号存 `btc_admin_account`（scrypt 哈希、`must_change_password`），会话存 `btc_admin_session`（只存 token SHA-256 哈希，12 小时过期，带掩码 IP 与最后活动时间），登录失败计数存 `admin_login_attempt`（用户名 / IP 双维度），审计存 `admin_audit_log`，配置存 `admin_config`，对外 key 存 `api_key`。账号口令与 API key 明文都不在代码与文档中保存，初始账号由 DDL 初始化。
- `api_key` 只存 `key_hash`（SHA-256 唯一）与 `key_prefix` / `key_suffix`（脱敏展示），配额列 `quota_per_minute` / `quota_total`、使用列 `used_total` / `last_used_at`、吊销列 `revoked` / `revoked_at`、`created_by`；建表 DDL 幂等，可重复执行。
- 配置中心三类键（`chains.availability` / `verdict.thresholds` / `copy.factual`）存 `admin_config`，`AppConfigService` 带 3 秒缓存，写入后立即失效缓存，账单与 verdict 读取实时配置；链开关覆盖 btc / eth / bsc / tron / sol / gram，行缺失或读取异常回落到 `app-config.defaults.ts` 的默认值（GRAM 默认开放），不阻断账单。
- 后台页面：健康概览、隐私说明、分享管理、配置中心、审计日志、会话管理、修改口令；初始口令未改时只能进修改口令页。
- 后台不做注册、找回口令、多角色权限；管理员入口只有 `/admin/login`，登录后进入 `/admin`（健康概览），`/admin/records` 为隐私说明页。
- 应用是公开访问，后台登录不依赖平台登录；`anon` 角色保留账号、会话等后台表的读取策略，仅供服务端后台接口使用，HTTP 层仍由 `AdminSessionGuard` 拦截。不要改成只允许 `authenticated`，否则匿名管理员无法用口令登录。
- 后台表（`btc_admin_account`、`btc_admin_session`、`admin_login_attempt`、`admin_audit_log`、`admin_config`、`api_key`）必须同时具备 `anon` 与 `authenticated` 策略：只给 `anon` 时，带平台登录身份的请求读不到失败计数、写不进审计（`42501` 被 catch 吞掉），锁定与审计会静默失效。`btc_query_record` 已停用（不再写入、无后台读取），新增后台表时两条策略一起建。

### 账单 PDF 版式

- 方案：pdfkit（纯 JS）+ 嵌入子集字体 `NotoSansCJKsc-Regular.otf`（GB2312 + ASCII + CJK 标点 + 全角符号），不读系统字体、不引外部 CDN；数字字号按列宽自适应缩小，避免长金额（ETH 18 位小数）被省略。
- 版式自上而下：标题 → 表头（地址 / 链 / 生成时间 / 来源 / 缓存提示）→ 三数字（本批到账 / 本批扣款 / 地址余额，含金额单位与副行说明）→ 结论（headline + reasons + 固定免责句）→ 月度汇总（列数 ≤6 用表格，多于 6 列按每月「标题 + 指标成对」分块排版）→ 逐笔明细表 → 限制说明与页脚页码。
- 分页：A4（595×842pt），边距 36/40pt，页脚保留 44pt；手动分页、表格行不跨页截断，超过 3 页停止排版并在末页打印「这份 PDF 只印到第 3 页，后面的明细请在页面账单里查看」，同时响应头 `X-Bill-Pdf-Truncated: true`。页脚文案为「第 N 页 / 共 M 页 · 账单指纹 <64 位 hex>」，与页面及校验接口保持同一串。
- 特殊状态原样呈现：空态打印「这个地址暂时没有可展示的流水」的说明行；待打包行在备注下次行打印预计提示；失败交易在备注下次行打印失败原因；合约/代币行金额为「—」并在备注下次行打印未纳入说明；金额、笔数、方向全部取自展示模型字符串，PDF 层不做换算与再统计。
- 内容守卫：渲染出的所有文本在返回前过 `bill-pdf.content-guard.ts`（`风险 / 可疑 / 谨慎 / 安全 / 建议打钱 / 跑路 / 骗子 / 混币` 与「置信度 / 评级 + 百分比」），固定免责句白名单豁免；命中记 `bill.pdf_blocked` 并返回 503 降级文案，不导出半成品。

### 配图清单

无。
