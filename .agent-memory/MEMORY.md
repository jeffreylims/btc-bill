# 项目记忆

## 链能力架构

- 统一链能力在 `server/modules/chain`：`ChainAdapter` + `ChainRegistryService`，对外是 `GET /api/chain/config` 和 `GET /api/chain/:chain/address/:address`。
- BTC 适配器 `server/modules/btc/btc-chain.adapter.ts` 只委托 `BtcService` 并写查询记录；旧 `/api/btc/address/:address` 兼容转发到同一适配器，不要出现两套口径。
- ETH/BSC 适配器统一抛 `CHAIN_NOT_AVAILABLE`（503），不得返回空账单或默认余额。

## 前端链配置

- 首页链名、地址格式、占位、未开放文案全部来自 `/api/chain/config`；`HomeContent` / `ChainSelector` 不再硬编码三链文案。
- 自动认链优先保留当前链，当前链无法处理该前缀时才切换；ETH 与 BSC 都配置 `0x`，避免 BSC 输入被误切到 ETH。

## 验收经验

- 同一快照下旧 `/api/btc` 与新 `/api/chain/btc` 返回 JSON 深等，`buildBillText` 输出逐字一致；链上实时数据会持续变化，改造前后实时账单不能直接逐字比较，需用基线数据重放或同快照双入口对比。
