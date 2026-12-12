# BTC 链上账单（人话账单查询工具）

输入 BTC 主网地址，把看不懂的链上流水翻译成普通人能看懂的账单：余额、收/支、手续费、确认状态、月度汇总、逐笔明细，并给出法币参考估值。

## 功能

- **地址查询**：输入 BTC 地址，输出余额、本批到账/扣款、最近一笔、待打包交易。
- **人话明细**：方向（收入 / 支出 / 自转 / 系统奖励）、手续费、确认数、地址类型、RBF 标记；逐笔可按方向、月份筛选，按时间或金额排序，展开查看输入输出地址。
- **月度汇总**：按北京时间归月，区分转账到账与系统奖励。
- **账单文档**：复制账单文本、导出 CSV；余额折成美元和人民币参考估值。
- **管理员后台**：查询记录落库，提供统计概览、按时间 / 地址 / 成功失败筛选、导出查询记录 CSV。
- **六链选择栏**：BTC / ETH / BSC / TRON / SOL / GRAM 均可查询；BSC 走 Etherscan 兼容接口，需在环境变量里配 `BSC_BASE_URL` / `BSC_API_KEY`。

## 技术栈

- 前端：React + Vite + TypeScript + TanStack Query + Tailwind
- 后端：NestJS + Drizzle ORM + TypeScript
- 数据来源：公开 Esplora 节点（mempool.space 为主，blockstream.info 备用）；BTC 价格取自 mempool.space，USD/CNY 汇率取自 open.er-api.com，均免 key

## 目录结构

```
client/src/pages/Home/        地址输入与三链选择
client/src/pages/Bill/        账单页（结论 → 待打包 → 逐笔明细 → 每月收付 → 限制）
client/src/components/btc/     结论卡、逐笔列表/表格、待打包、账单文档、名词注解等
client/src/components/admin/  后台布局、图表、筛选与记录表格
client/src/pages/Admin/       后台登录、统计概览、查询记录
server/modules/btc/           账单接口（双节点备用），返回账单时写入查询记录
server/modules/query-log/     查询记录写入、筛选分页、统计聚合、CSV 生成
server/modules/admin/         管理员登录、会话守卫、统计/记录/导出接口
shared/api.interface.ts       前后端共享类型与固定取值
```

## 本地开发

前置环境：Node.js 22+

```bash
npm install
npm run dev          # 启动前后端
npm run type:check   # 类型检查
npm run lint         # 代码检查
npm run build        # 构建生产产物
```

## 数据口径与限制

- 金额内部统一用聪（sat）计算，1 BTC = 100,000,000 sat，展示时再换算成 BTC。
- 账单本身不持久化，每次进入实时拉取，服务端带 60 秒内存缓存。
- 上游接口通常最多返回约 50 笔已确认、50 笔待打包，并非完整历史。
- 不含铭文、BRC-20、Runes 等代币余额；不识别已被替换、被丢弃、冲突状态（上游无对应字段）。
- 主币到账、扣款、余额三个数字只算原生币，代币一律不进；EVM（ETH/BSC）的 ERC-20/BEP-20 另列「代币资产」与「代币流水」（转入/转出/授权/失败）。TRON TRC-20、SOL SPL 当前免密钥上游取不稳，标为“代币数据源未取到”，不会当成 0。
- 代币估值：稳定币按 1 USD 参考，非稳定币价格暂未取到、估值留空；人民币估值待行情汇率接入。
- 法币估值仅供参考，价格随行情波动。
- 只客观陈述链上事实，不做风险定性，不荐币、不带单。

## 后台

后台需账号口令登录，凭据由部署方保管，不在本仓库写明。
