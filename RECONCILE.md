# 地址账单三数字对账

对账时间：2026-12-11 15:40–16:05（北京时间）。本轮业务代码零改动，只新增本文件。

## 一、口径与取数方式

**页面值**：`GET /api/v1/chain/:chain/address/:address?refresh=1`，取 `metrics` 里 `icon=in`、`icon=out`、`icon=wallet` 三张卡。到账/扣款按显示文本还原成最小单位（BTC sat 8 位、ETH wei 18 位、TRON sun 6 位、SOL lamports 9 位，显示不截断精度，仅去尾零）；余额直接取 `balance.raw`。

**对照值**：另起脚本独立向上游重新取原始记录，按既定口径逐笔加总，不读页面任何汇总字段。

| 链 | 上游接口 | 逐笔口径 |
|---|---|---|
| BTC | `mempool.space/api/address/:addr`（余额 = `funded_txo_sum − spent_txo_sum`）、`/address/:addr/txs` | `vout` 命中本地址记流入，`vin.prevout` 命中本地址记流出；coinbase 不计到账；`out` 记流出额，`self` 只记手续费 |
| ETH | Routescan `action=balance`、`action=txlist&offset=51&sort=desc` 取前 50 笔 | `in` 记流入（失败为 0）；`out` 记 `value + gasUsed × gasPrice`；成功且带方法调用、金额 > 0 的特殊转入不计普通到账；自转两栏都不计 |
| TRON | TronGrid `/v1/accounts/:addr`、`/v1/accounts/:addr/transactions?only_confirmed=true&limit=50` | 只有 `TransferContract` 计本金，其余合约/代币行金额记 0；本地址作发送方时手续费计入扣款；失败交易本金不计到账、费用仍计扣款 |
| SOL | publicnode `getBalance`、`getSignaturesForAddress(limit=51)` 取前 50 笔、逐笔 `getTransaction(maxSupportedTransactionVersion=1)` | 只统计 system transfer；`meta.err` 非空视为失败、本金不计到账；本地址付费时手续费计入扣款 |

**差异定义**：页面 − 上游，按各链最小单位做整数比较，三项全为 0 才算通过，不做「大致对得上」的表述。

## 二、对账结果（20 / 20 三项差异为 0）

| # | 链 | 类别 | 地址 | 页面 到账 | 页面 扣款 | 页面 余额 | 上游 到账 | 上游 扣款 | 上游 余额 | 三项差异 | 本批笔数 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | BTC | 交易所冷钱包 | `34xp4vRoCGJym3xR7yCVPFHoCNxv4Twseo` | 0.00268034 BTC | 248597.55365866 BTC | 0.03960242 BTC | 0.00268034 BTC | 248597.55365866 BTC | 0.03960242 BTC | 0 / 0 / 0 | 50 |
| 2 | BTC | 只收不出 | `3K9KZZPB8NRwZVP5wNKX4VYhnswrJxpgZ4` | 0 BTC | 0 BTC | 0.02692076 BTC | 0 BTC | 0 BTC | 0.02692076 BTC | 0 / 0 / 0 | 50 |
| 3 | BTC | 活跃散户 | `bc1qlfj0w9wjhr43nwc684srvze4a96n5yh0qj8c63` | 0.04978529 BTC | 0.03567108 BTC | 0.00044183 BTC | 0.04978529 BTC | 0.03567108 BTC | 0.00044183 BTC | 0 / 0 / 0 | 50 |
| 4 | BTC | 新地址 | `bc1q9v70qn9hqfkaecnp58at9we7wvv7fkjv579m05` | 0.0051 BTC | 0 BTC | 0.0051 BTC | 0.0051 BTC | 0 BTC | 0.0051 BTC | 0 / 0 / 0 | 1 |
| 5 | BTC | 长期冷钱包（顶替合约位） | `1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa` | 0.02026277 BTC | 0 BTC | 57.79524744 BTC | 0.02026277 BTC | 0 BTC | 57.79524744 BTC | 0 / 0 / 0 | 50 |
| 6 | ETH | 交易所热钱包 | `0x28C6c06298d514Db089934071355E5743bf21d60` | 0.014983037366675609 ETH | 0.000952432954735146 ETH | 0.8183023704434918 ETH | 0.014983037366675609 ETH | 0.000952432954735146 ETH | 0.8183023704434918 ETH | 0 / 0 / 0 | 50 |
| 7 | ETH | 只收不出 | `0x000000000000000000000000000000000000dEaD` | 0.009162051619889484 ETH | 0 ETH | 12642.970658561948475866 ETH | 0.009162051619889484 ETH | 0 ETH | 12642.970658561948475866 ETH | 0 / 0 / 0 | 50 |
| 8 | ETH | 活跃散户 | `0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045` | 0.001441 ETH | 0.000038973111254332 ETH | 5.874837165414804733 ETH | 0.001441 ETH | 0.000038973111254332 ETH | 5.874837165414804733 ETH | 0 / 0 / 0 | 50 |
| 9 | ETH | 新地址 | `0x2c071abe0803100946c9eb8b4f6c01cb2aacffcc` | 0.0008 ETH | 0 ETH | 0.0008 ETH | 0.0008 ETH | 0 ETH | 0.0008 ETH | 0 / 0 / 0 | 1 |
| 10 | ETH | 合约地址 | `0xdAC17F958D2ee523a2206206994597C13D831ec7` | 0 ETH | 0 ETH | 0.000000000000000042 ETH | 0 ETH | 0 ETH | 0.000000000000000042 ETH | 0 / 0 / 0 | 50 |
| 11 | TRON | 交易所热钱包 | `TLa2f6VPqDgRE67v1736s7bJ8Ray5wYjU7` | 0 TRON | 0 TRON | 14494.935477 TRON | 0 TRON | 0 TRON | 14494.935477 TRON | 0 / 0 / 0 | 50 |
| 12 | TRON | 活跃散户 | `TK9QjNEipjmshkca2ScVqj8UcfeEjihwn9` | 6638.172734 TRON | 6638.203736 TRON | 0.000002 TRON | 6638.172734 TRON | 6638.203736 TRON | 0.000002 TRON | 0 / 0 / 0 | 50 |
| 13 | TRON | 只收不出 | `T9yD14Nj9j7xAB4dbGeiX9h8unkKHxuWwb` | 1.786922 TRON | 0 TRON | 773997.232814 TRON | 1.786922 TRON | 0 TRON | 773997.232814 TRON | 0 / 0 / 0 | 50 |
| 14 | TRON | 热钱包/归集地址 | `TUEybdGNBWz1ynHCnm37T2CaARcTCVy2jn` | 0.000137 TRON | 68.5045 TRON | 10865.614056 TRON | 0.000137 TRON | 68.5045 TRON | 10865.614056 TRON | 0 / 0 / 0 | 50 |
| 15 | TRON | 合约地址 | `TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t` | 0 TRON | 0 TRON | 1100051.599248 TRON | 0 TRON | 0 TRON | 1100051.599248 TRON | 0 / 0 / 0 | 50 |
| 16 | SOL | 交易所热钱包 | `9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM` | 0 SOL | 0 SOL | 9000003.432443312 SOL | 0 SOL | 0 SOL | 9000003.432443312 SOL | 0 / 0 / 0 | 7 |
| 17 | SOL | 只收不出 | `1nc1nerator11111111111111111111111111111111` | 0.000000045 SOL | 0 SOL | 0 SOL | 0.000000045 SOL | 0 SOL | 0 SOL | 0 / 0 / 0 | 50 |
| 18 | SOL | 活跃散户 | `CGPw6BNVzUAke7f5DUCC4v1vSHNPr4BgSCD39HFPz6QC` | 0 SOL | 0.00050005 SOL | 0.162586378 SOL | 0 SOL | 0.00050005 SOL | 0.162586378 SOL | 0 / 0 / 0 | 50 |
| 19 | SOL | 新地址 | `3uEjmcY6bCc6Ehyuq12EaU8b1cyhpqHeZfum9p5JyTy5` | 0 SOL | 0.000015 SOL | 0.001240129 SOL | 0 SOL | 0.000015 SOL | 0.001240129 SOL | 0 / 0 / 0 | 2 |
| 20 | SOL | 程序地址（合约） | `TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA` | 0 SOL | 0 SOL | 0.261230698 SOL | 0 SOL | 0 SOL | 0.261230698 SOL | 0 / 0 / 0 | 50 |

取样说明：BTC #2 是矿工 coinbase 收款地址（本批 50 笔全为系统奖励，所以到账为 0）；#5 用创世地址顶替合约位。全部地址从各链最新区块、公开已知地址或已取样地址的交易对手方筛出，没有手工构造的地址。

## 三、上游可达性与取数偏差记录

| 源 | 结果 |
|---|---|
| `mempool.space/api` | 可达，tip 高度 0.88s；`/address/:addr/txs` 对交易所地址响应约 1.7 MB，正常 |
| `blockstream.info/api` | 可达 0.71s，作为备用源本轮未触发切换 |
| `api.routescan.io/.../etherscan/api` | 可达 0.56s；`module=proxy` 支持 `eth_getBlockByNumber`（本轮仅用于取样新地址） |
| `api.trongrid.io` | 可达但慢（`getnowblock` 首次 10.4s）；免费额度会限流，本轮出现 `request credit rate exceeded`（429），放慢到 30 秒一个地址并退避重试后全部通过 |
| `solana-rpc.publicnode.com` | 可达，GET 根路径返回 301 属正常，JSON-RPC POST 正常 |

两次取数重试（与页面口径无关，仅取数节奏）：

1. BTC #1 首轮因上游 `/txs` 响应体过大超过 30s 超时，放宽到 180s 后一次通过，数值与页面一致。
2. TRON 首轮 5 个地址撞上 TronGrid 限流，页面接口返回 503 `CHAIN_NOT_AVAILABLE`；冷却后逐个取数全部一致。该 503 是上游限流导致的真实降级，不是口径差异。

余额会随新块变化（BTC/SOL 尤其明显），本表是同一时点的快照；重跑可能得到不同但同样自洽的数字。

## 四、特殊情况说明

### 1. 只统计最近一批可见交易（约 50 笔）的范围边界

- 批次大小：BTC 取 `mempool.space/address/:addr/txs` 单页（本批 50 笔）；ETH `TX_LIMIT=50`（先按 `offset=51` 探测是否还有更早记录）；TRON `limit=50`；SOL `getSignaturesForAddress(limit=51)` 取前 50 笔。表内「本批笔数」就是这批的条数，页面 `truncated=true` 表示上游还有更早记录。
- 三个大数字都是这批已确认交易的加总，不是链上完整历史：BTC #1 的 248597.55365866 BTC 扣款、TRON #11 的 14494.935477 TRON 余额、SOL #16 的 9000003.432443312 SOL 余额这类大额对象，三数字与这批记录一致，但绝不能当成该地址的全部历史。
- 边界地址如何标注：本批笔数 50 且页面 `truncated=true` 的 16 个地址（#1、#2、#3、#5、#6、#7、#8、#10、#11、#12、#13、#14、#15、#17、#18、#20）都属于「样本被截断」；#4、#9、#16、#19 未截断（分别 1、1、7、2 笔），其数字接近完整历史。首笔时间、活跃天数、收付笔数都只能按这批记录解读。

### 2. 代币转账不计入主币到账/扣款，余额也不含代币

- ETH #10（USDT 合约）：本批 50 笔全是打到合约上的方法调用，转账金额都是 0 ETH，普通到账为 0；页面与上游都是 0/0，余额只显示该合约自身持有的 42 wei ETH，不含 USDT。
- TRON #11（Binance）：本批 50 笔全是 TRC-20 合约调用（4 笔失败），原生到账与扣款都是 0；余额只显示账户自身的 TRX。
- SOL #16（Binance）、#20（SPL Token 程序）：本批交易全是代币/程序调用，按 system transfer 统计后到账扣款均为 0。
- 合约/代币行的本金一律不并入主币收付；只有本地址实际支付的费用（TRON #14 的 68.5045 TRON 手续费）才计入扣款。

### 3. gas 计入扣款、失败交易本金不计到账但费用仍计扣款、待打包不计入已确认合计

- gas 计入扣款：ETH #6 扣款按「发出 value + 本地址支付的 gas」逐笔相加，与页面一致；TRON #14 的 9 笔发出全为合约调用，call value 为 0，扣款 68.5045 TRON 逐笔核对等于这 9 笔手续费之和；SOL #18 扣款 0.00050005 SOL 由每笔 5000 lamports 基础费用与极小额转账本金相加得到。
- 失败交易：TRON #11 本批 50 笔里 46 成功 / 4 失败，SOL #20 本批 50 笔里 33 成功 / 17 失败，失败笔本金都没有进到账，只有费用进扣款；两者页面到账、扣款都是 0，与上游一致。
- 待打包：BTC 上游 `/txs` 会带回未确认交易，对账时按 `status.confirmed === true` 过滤，页面三数字也不含待打包；两者一致。
- 自转：BTC #3 的 6 笔自转只把手续费记进扣款，找零不重复计入到账；ETH 自转两栏都不计。

## 五、需要点名的偏差与顶替

1. **TRON 新地址未稳定取样**：从最新区块取的收款地址在 15 分钟内被索引补齐到 50 笔（链上索引滞后），无法稳定代表「新地址」，该槽位改用真实热钱包 `TUEybdGNBWz1ynHCnm37T2CaARcTCVy2jn`（#14）。「新地址」类别由 BTC #4、ETH #9、SOL #19 覆盖。
2. **BTC 无合约概念**：#5 用创世地址（长期沉默的冷钱包）顶替合约位，已在类别里注明。
3. 三项差异全部为 0，没有需要解释的金额差；20 个地址的三数字均与独立上游加总一致。
