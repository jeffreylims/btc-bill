# 自建部署记录（去平台化）

本文件记录把「链上账单」从妙搭平台托管迁到自有服务器 Docker 的完整步骤。
业务功能、账单口径、结论规则一律未改；只替换运行底座（启动方式、数据库连接、前端请求层、静态托管）。

---

## 1. 机器要求

| 项 | 最低 | 说明 |
|---|---|---|
| 操作系统 | Linux x86_64 / arm64 | 需要 Docker Engine 24+ 与 Docker Compose v2 |
| CPU / 内存 | 2 vCPU / 2 GB | 账单查询是外网 IO 型，2 GB 足够；1 GB 建议加 swap |
| 磁盘 | 20 GB | 镜像约 1.2 GB；PG 只存后台账号/会话/审计/配置/分享/API key 与短期计数窗口，前台查询不落库、不随访问量增长 |
| 出网 | 需要 | 访问上游数据源：mempool.space、blockstream.info、Routescan、TronGrid、Solana publicnode、TonCenter |
| 端口 | 80（可选 443） | 对外访问不带端口，证书就绪后走 443 |
| Node 版本（非 Docker 方式） | 22.x | 与容器镜像一致，低于 20 不支持内置 fetch |

账单 PDF 用随包中文字体（`server/assets/fonts/NotoSansCJKsc-Regular.otf`，构建时由 `nest-cli.json` 的 assets 复制到 `dist/server/assets/fonts`），容器内不需要安装任何中文字体，也不访问字体 CDN；需要换字体时用 `BILL_PDF_FONT_PATH` 指向自定义 otf/ttf，找不到字体时接口直接报错而不是悄悄退回系统字体。

---

## 2. 一条命令起全站

```bash
cd <仓库根目录>
cp .env.production.example deploy/.env   # 首次部署：必须改 POSTGRES_PASSWORD / DATABASE_URL / ADMIN_INITIAL_PASSWORD / SITE_BASE_URL
docker compose -f deploy/docker-compose.yml up -d --build
```

- compose 文件在 `deploy/docker-compose.yml`，默认读取同目录 `deploy/.env`。
- 四个服务：`nginx`（对外 80/443）→ `app`（容器内 3000）→ `postgres`（数据卷 `pgdata`），外加 `backup`（每日 pg_dump，数据卷 `backups`）。
- `app` 的入口脚本 `deploy/entrypoint.sh` 会先执行 `node dist/server/database/init.cli.js`（幂等建表 + 初始账号），再启动服务；`init.cli.js` 可重复执行。
- 首次启动后访问 `http://<服务器 IP>/` 即为前台账单页，后台在 `/admin/login`。

常用运维命令：

```bash
docker compose -f deploy/docker-compose.yml ps            # 状态与健康检查
docker compose -f deploy/docker-compose.yml logs -f app   # 应用日志
docker compose -f deploy/docker-compose.yml up -d --build # 改代码后重建
docker compose -f deploy/docker-compose.yml down          # 停止（保留数据卷）

# 备份相关
docker compose -f deploy/docker-compose.yml exec backup /usr/local/bin/backup.sh   # 立即备份一次
docker compose -f deploy/docker-compose.yml logs --tail=20 backup                  # 看备份轮次
docker run --rm -v <项目名>_backups:/backups alpine ls -lh /backups                # 列出备份文件
```

---

## 3. 环境变量逐项清单

分环境模板：开发/本地用根目录 `.env.development.example`（复制为 `.env`），生产用 `.env.production.example`（复制为 `deploy/.env`）。两份只差 `NODE_ENV`、调试开关与备份参数，业务变量同名同义。

**dev / prod 的差别**

| 项 | development | production |
|---|---|---|
| `NODE_ENV` | `development` | `production` |
| 日志级别 | `log / warn / error / debug / verbose` | `log / warn / error`（debug、verbose 不输出） |
| `DEBUG_ENDPOINTS_ENABLED` | 可开 | 代码强制按 false 处理，即使写成 `true` 也不生效 |
| 故障注入 `POST /api/admin/v1/upstream/fault` | 可用 | 恒返回 403，不注入任何故障 |
| 错误响应 | 含 `stack` / `cause` 便于排查 | 不下发堆栈与内部错误正文，只给人话信息 |

### 数据库

| 变量 | 必填 | 含义 |
|---|---|---|
| `POSTGRES_DB` | 否 | postgres 容器初始化库名，默认 `chain_bill`。仅在数据卷首次创建时生效 |
| `POSTGRES_USER` | 否 | 数据库用户名，默认 `chain_bill`，同上仅首次生效 |
| `POSTGRES_PASSWORD` | **是** | 数据库口令，无默认值，缺失时 compose 直接报错退出 |
| `DATABASE_URL` | **是** | 应用连接串，主机名必须是 compose 服务名：`postgres://<user>:<pass>@postgres:5432/<db>` |
| `DB_POOL_MAX` | 否 | 连接池上限，默认 10 |

### 应用

| 变量 | 必填 | 含义 |
|---|---|---|
| `SERVER_PORT` | 否 | 容器内监听端口，默认 3000；改这里要同步改 `deploy/nginx.conf` 的 upstream。本地 Vite dev 反代目标也用它，默认 `http://localhost:3000` |
| `SERVER_HOST` | 否 | 监听地址，默认 `0.0.0.0` |
| `TRUST_PROXY` | 否 | 可信代理层数：`0`/`false`=直连、不信任任何代理；整数 `n`=信任最近 n 跳反代；默认 `1`（一层 nginx/网关/CDN）。填错会把所有用户的真实 IP 读成代理地址，限流与掩码 IP 都会失真 |
| `ADMIN_INITIAL_USERNAME` | 否 | 初始管理员账号，默认 `admin` |
| `ADMIN_INITIAL_PASSWORD` | **是** | 初始管理员口令。只在库里还没有该账号时写入，存 scrypt 哈希，不存明文；后续改口令在后台「修改口令」完成 |
| `NODE_ENV` | 否 | 运行环境，生产必须 `production`；决定日志级别与调试开关是否生效 |
| `SELF_HOSTED` | 否 | 历史自建入口标记，当前代码不再读取，无需配置；镜像内固定走自建模块与视图路由 |
| `BODY_SIZE_LIMIT` | 否 | 请求体上限，默认 `1mb` |
| `CLIENT_DIST_DIR` | 否 | 前端静态目录，默认按 `dist/client` 解析；把静态文件挂外部卷时才填 |
| `BILL_PDF_FONT_PATH` | 否 | PDF 中文字体自定义路径（otf/ttf）；留空用随包 `NotoSansCJKsc-Regular.otf`，找不到字体直接报错，不退回系统字体 |
| `LOG_DIR` | 否 | 应用日志目录，默认 `/var/log/chain-bill`，落 `applogs` 卷 |
| `SITE_BASE_URL` | **是** | 主站对外地址（如 `https://bill.example.com`），用于 `sitemap.xml` / `robots.txt` 的 Sitemap 行，同时是主站 host 与默认 admin 子域的来源 |
| `ADMIN_BASE_URL` | 生产必填 | 后台独立子域地址（如 `https://admin.bill.example.com`）；配了它才启用 Host 隔离，缺省时按 `admin.<SITE_BASE_URL 的 host>` 推导（localhost / IP 不推导）。别名 `ADMIN_HOST` 只填裸 host 也可 |
| `ADMIN_COOKIE_DOMAIN` | 否 | 后台会话 Cookie 的 `Domain`，留空取 `ADMIN_BASE_URL` 的 host。**必须填后台子域，不能填主站域** |
| `MAIN_DOMAIN` | 是（compose） | 主站裸域名，nginx 模板 `server_name` 用；只填域名不填协议 |
| `ADMIN_DOMAIN` | 是（compose） | 后台子域，nginx 模板 `server_name` 用；必须与 `ADMIN_BASE_URL` 的 host 一致 |
| `VITE_API_BASE_URL` | 否 | 前端接口基址。同源部署留空（走相对 `/api`）；前后端分域才填完整地址 |
| `VITE_BASE_PATH` | 否 | 前端路由 basename，站点根部署留 `/`；反代到子路径（如 `/bill/`）时填 `/bill/`。别名 `CLIENT_BASE_PATH` 同效 |
| `CLIENT_DEV_PORT` | 否 | 仅本地开发：前端 Vite dev server 端口，默认 8080；生产构建不读 |
| `CORS_ORIGIN` | 否 | 跨域来源追加列表，逗号分隔。生产默认白名单只含 `https://addressbill.com`、`https://www.addressbill.com` 与本地开发地址（localhost/127.0.0.1 的 3000、8080）；需要再放行其他域时在此追加。同源静态托管留空即可 |

### 限流与调试

| 变量 | 默认值 | 含义 |
|---|---|---|
| `RATE_LIMIT_ENABLED` | `true` | 前台账单查询限流总开关；关掉只影响前台，不影响后台接口 |
| `RATE_LIMIT_IP_PER_MINUTE` | `30` | 同一 IP 每分钟最多查询次数 |
| `RATE_LIMIT_ADDRESS_PER_HOUR` | `20` | 同一被查询地址每小时最多查询次数 |
| `DEBUG_ENDPOINTS_ENABLED` | 生产 `false` | 故障注入等调试端点开关；production 下忽略该值，恒关 |

### 监控告警

| 变量 | 默认值 | 含义 |
|---|---|---|
| `MONITOR_ALERT_ENABLED` | `true` | 告警评估总开关，关掉只统计不推送 |
| `MONITOR_EVAL_INTERVAL_SECONDS` | `30` | 评估周期（秒），最小 10 |
| `MONITOR_WINDOW_MINUTES` | `5` | 指标统计窗口（分钟），上限 60 |
| `MONITOR_MIN_SAMPLES` | `5` | 成功率与 P95 判定的最小样本数，低于它只看熔断 |
| `MONITOR_SUCCESS_RATE_MIN` | `0.9` | 成功率阈值，写 `0.9` 或 `90` 等价 |
| `MONITOR_P95_LATENCY_MS` | `3000` | P95 耗时阈值（毫秒） |
| `ALERT_WECHAT_WEBHOOK_URL` | 空 | 企业微信群机器人 webhook，留空跳过该通道 |
| `ALERT_SMTP_HOST` / `ALERT_SMTP_FROM` / `ALERT_SMTP_TO` | 空 | 三项齐备才启用邮件通道，`TO` 逗号分隔 |
| `ALERT_SMTP_PORT` | `465` | SMTP 端口，`ALERT_SMTP_TLS=starttls` 时通常改 `587` |
| `ALERT_SMTP_TLS` | `implicit` | `implicit`（465 直连 TLS）/ `starttls` / `none` |
| `ALERT_SMTP_USER` / `ALERT_SMTP_PASSWORD` | 空 | SMTP 登录名与口令，留空则不做 AUTH |

通道地址与凭据只从环境变量读取，代码里没有任何默认 webhook、邮箱或口令；全部未配置时告警只写结构化日志与 `admin_audit_log` 审计，不影响账单主流程。

### 备份

| 变量 | 默认值 | 含义 |
|---|---|---|
| `BACKUP_DIR` | `/backups` | 容器内备份目录，映射 `backups` 卷 |
| `BACKUP_RETENTION_DAYS` | `7` | 保留天数，超过即删除，只留最近 7 天 |
| `BACKUP_INTERVAL_SECONDS` | `86400` | 备份间隔，默认每天一次 |

### 上游数据源

| 变量 | 默认值 |
|---|---|
| `BTC_PRIMARY_BASE_URL` | `https://mempool.space/api` |
| `BTC_BACKUP_BASE_URL` | `https://blockstream.info/api` |
| `BTC_ESPLORA_PRIMARY_URL` | `https://mempool.space/api`；区块浏览器（/explorer）主 Esplora 节点 |
| `BTC_ESPLORA_FALLBACK_URL` | `https://blockstream.info/api`；浏览器备用 Esplora 节点，主源失败/超时/5xx 自动切 |
| `EXPLORER_UPSTREAM_TIMEOUT_MS` | `8000`；浏览器上游单次请求超时（毫秒） |
| `EXPLORER_RATE_LIMIT_PER_MINUTE` | `120`；浏览器接口同 IP 每分钟调用上限 |
| `ETH_BASE_URL` | `https://api.routescan.io/v2/network/mainnet/evm/1/etherscan/api` |
| `BSC_BASE_URL` | `https://api.etherscan.io/v2/api`（Etherscan 兼容端点，可换自建代理） |
| `BSC_API_KEY` | 无默认值；BSC 必须配，否则查询返回「币安链数据服务暂时不可用」 |
| `TRON_BASE_URL` | `https://api.trongrid.io` |
| `SOL_BASE_URL` | `https://solana-rpc.publicnode.com` |
| `GRAM_BASE_URL` | `https://toncenter.com/api/v3` |
| `TRON_TOKEN_BASE_URL` | `https://apilist.tronscanapi.com`；TRC-20 余额与流水索引（免 key），与主币 `TRON_BASE_URL` 分开统计健康失败率 |
| `SOL_TOKEN_RPC_URL` | 无默认值；SPL 代币走 Helius 节点，需填带 api-key 的完整 RPC 地址（待接入） |
| `GRAM_TOKEN_BASE_URL` | `https://toncenter.com/api/v3`；TON Jetton 索引，`GRAM_TOKEN_API_KEY` 为免费 key（待接入） |
| `ETH_RPC_URL` | `https://ethereum-rpc.publicnode.com`；失败交易链上重放用的 EVM RPC，需 archive 历史状态才能取到真实 revert；公共节点不开放历史状态时退回推测 |
| `BSC_RPC_URL` | `https://bsc-rpc.publicnode.com`；同上，BSC 失败交易重放 RPC |
| `FIAT_FX_URL` | `https://open.er-api.com/v6/latest/USD`；USD/CNY 参考汇率源，主币与代币折人民币复用；取不到时人民币估值留空，不编造汇率 |

代码里不再硬编码这些地址：`server/modules/upstream/upstream.sources.ts` 与 `server/modules/chain/chain.config.ts` 读同名环境变量，缺失才回落上面的默认值。换自建节点或代理时改环境变量即可，不用改代码。

### 对外端口

| 变量 | 默认值 | 含义 |
|---|---|---|
| `HTTP_PORT` | 80 | 宿主机映射到 nginx 80 |
| `HTTPS_PORT` | 443 | 宿主机映射到 nginx 443（证书就绪后使用） |

---

## 3.0 后台子域隔离

后台页面与后台接口与前台同进程，但按 **请求 Host 头** 分流：

| 请求 | 主站域（`MAIN_DOMAIN` / `www.`） | 后台子域（`ADMIN_DOMAIN`） |
|---|---|---|
| `/`、`/bill/...`、法律页 | 200 前台页面（含隔离自检脚本） | 302 → `/admin/login` |
| `/admin`、`/admin/*` | **404**（纯文本 `Not Found`，不回前台壳） | 200 后台 SPA |
| `/api/admin/v1/*`（含旧 `/api/admin/*`） | **404**（`{"error":{"code":"NOT_FOUND",...}}`） | 正常（无会话 401） |
| `/api/v1/*`、`/openapi/*` | 正常 | 正常 |

- 判定代码：`server/common/host-routing/host-isolation.ts`（`isAdminPath` + `createHostIsolationMiddleware`），在 `server/main.selfhost.ts` 里注册于控制器路由之前。
- 开关：只有配出后台 host（`ADMIN_BASE_URL` / `ADMIN_HOST` / 公网域名推导）时才启用；本地 `localhost`、IP 未配 host 时不启用，后台照旧同域可访问。
- 会话 Cookie：名 `btc_admin_session`，属性 `HttpOnly; Secure(production); SameSite=Strict; Path=/; Domain=<ADMIN_COOKIE_DOMAIN>`，有效期 12 小时。Domain 是后台子域，浏览器不会把这条 Cookie 发给主站域，主站 `document.cookie` 读不到。退出时 `clearCookie` 带同一 Domain，否则删不掉子域那份。

### 隔离自检脚本（可复验）

主站页面（仅在启用隔离时）由服务端在 `</head>` 前注入一段脚本，网上抓不到、也不入库；后台子域与未隔离环境不注入。

脚本做什么：读 `document.cookie`，按 `btc_admin_session=` 前缀匹配，结果写到 `window.__ADMIN_COOKIE_ISOLATION__`：

```js
window.__ADMIN_COOKIE_ISOLATION__ = {
  cookieName: 'btc_admin_session',
  host: location.host,
  found: false,   // 主站域应恒为 false
  ok: true,       // found === false 时为 true
  checkedAt: '2026-12-11T13:45:20.117Z'
};
```

复验步骤：在后台子域登录（Cookie 落到 `admin` 子域）→ 打开主站任意页面 → 控制台执行 `window.__ADMIN_COOKIE_ISOLATION__`，预期 `found: false, ok: true`；同时在主站执行 `document.cookie` 也看不到 `btc_admin_session`。

## 3.1 监控告警

- 统计计数落 Postgres `counter_event` 表，重启不清零、多副本共用；不引外部时序服务。采集项：成功率、P95 耗时、上游 429、本站限流 429、熔断累计打开次数、当前熔断态、最近错误；后台登录失败锁定按用户名维度另计。熔断连续失败计数、熔断时间戳、半开探测占位等实时并发状态保留在进程内存，跨实例不共享。
- 评估周期默认 30 秒（`MONITOR_EVAL_INTERVAL_SECONDS`，最小 10），窗口默认 5 分钟（`MONITOR_WINDOW_MINUTES`）。P95 取窗口内耗时升序第 `ceil(n×0.95)` 个；429 中上游返回的按每次尝试计数，本站限流按链计数并只挂该链主源。
- 判定：单源成功率 < 阈值、P95 > 阈值、熔断 `open` 任一命中即告警；样本数不足 `MONITOR_MIN_SAMPLES` 时只判熔断。状态机翻转才推送，同一异常不重复轰炸；恢复要求窗口内确有成功样本，否则保持告警态不假报恢复。
- 推送：企业微信群机器人（markdown 消息）与可选 SMTP 邮件并行；任一通道失败只记 `alert.wechat_failed` / `alert.smtp_failed` 日志，不影响评估循环与账单请求。每次翻转同时写 `admin_audit_log`（`alert_triggered` / `alert_recovered`，actor 为 `monitor`，不含完整地址和完整 IP）。
- 指标只读接口：`GET /api/admin/v1/monitor/metrics`（后台会话守卫，初始口令未改也可读），返回各源指标、阈值、通道状态、站点限流汇总、登录锁定计数与最近 20 条告警事件。

## 3.2 限流与反爬

- 前台账单查询接口 `GET /api/v1/chain/:chain/address/:address`（含旧路径兼容入口）按两个维度限流：同一 IP 每分钟 30 次，同一被查询地址每小时 20 次。
- 超限返回 HTTP 429，响应头带 `Retry-After`（秒），响应体为 `{"error":{"code":"TOO_MANY_REQUESTS","message":"..."}}`，文案是「查询太频繁了：同一网络每分钟最多查 30 次，请 60 秒后再试。」这类人话，不含错误码堆栈。
- 后台接口（`/api/admin/v1/*`）不挂这个守卫，登录失败锁定仍是独立机制（5 次锁 15 分钟）。
- 计数落 Postgres `counter_event` 表按滑动窗口统计，重启不清零、多副本共用同一计数；不做独立分布式限流组件。
- 站点根提供 `robots.txt` 与 `sitemap.xml`：`/admin`、`/api/`、`/openapi/` 为 Disallow，首页与账单页允许抓取；sitemap 列首页与三个法律页面，账单页按地址动态生成故不逐条列出。

## 3.2 备份与恢复

- `backup` 服务与 `app` 同时启动，循环执行 `deploy/backup.sh`：`pg_dump --format=custom --no-owner --no-privileges` 输出到 `backups` 卷的 `/backups/<db>-<UTC时间戳>.dump`，默认每 24 小时一次。
- 每次备份后按修改时间清理：删除早于「当前时间 - `BACKUP_RETENTION_DAYS` 天」的文件，最终只留最近 7 天；备份失败只打日志，不删旧文件。
- 恢复演练：

```bash
docker compose -f deploy/docker-compose.yml exec -T postgres \
  pg_restore --clean --if-exists -U "$POSTGRES_USER" -d "$POSTGRES_DB" < <(docker run --rm -v <项目名>_backups:/backups alpine cat /backups/<文件名>.dump)
```

- 恢复后重跑一次 `init.cli.js`（容器启动时自动执行）即可补齐缺失的索引与约束，脚本幂等。

## 3.3 法律页面

- 前台新增三页：`/privacy`（隐私政策）、`/terms`（服务条款）、`/disclaimer`（免责声明），页脚固定入口。
- 三页只陈述客观事实：隐私页说明记录什么、日志只留地址掩码与 IP 掩码；条款页写清限流与数据来源；免责声明与账单页固定免责句一致——「仅陈述链上已发生的事实，不代表风险判断，也不构成投资建议」。

## 4. 首次初始化步骤

1. 准备 `deploy/.env`（至少填 `POSTGRES_PASSWORD`、`DATABASE_URL`、`ADMIN_INITIAL_PASSWORD`）。
2. `docker compose -f deploy/docker-compose.yml up -d --build`。
3. 等 `postgres` 健康、`app` 起来（`docker compose ps` 里 app 为 `healthy`）。
4. `app` 启动时自动执行建表：6 张业务表 `IF NOT EXISTS` 创建，缺索引补索引；已存在则跳过，可反复执行。
5. 同一脚本在 `btc_admin_account` 为空时写入初始管理员（scrypt 哈希 + `must_change_password=true`）。
6. 浏览器打开 `/admin/login`，用 `ADMIN_INITIAL_USERNAME` / `ADMIN_INITIAL_PASSWORD` 登录，会被强制跳到 `/admin/password` 改口令；改完后所有后台功能才可用。
7. 改完口令可把 `deploy/.env` 里的 `ADMIN_INITIAL_PASSWORD` 清空或改为占位值（不会再被使用，因为账号已存在）。

重新初始化（清库重来）：`docker compose -f deploy/docker-compose.yml down -v` 会删除 `pgdata` 卷，下次启动重新建表与建号。

---

## 5. DNS 解析记录模板

| 类型 | 主机记录 | 记录值 | 说明 |
|---|---|---|---|
| A | `@`（根域，如 `bill.example.com`） | `<服务器公网 IPv4>` | 主站 |
| A | `admin` | `<服务器公网 IPv4>` | 后台子域，必须解析，否则登录页打不开 |
| A | `www` | `<服务器公网 IPv4>` | 可选，与根域同 IP |
| CNAME | `www` | `bill.example.com` | 二选一，与上面 A 记录不要同时配 |
| AAAA | `@` | `<服务器公网 IPv6>` | 服务器有 IPv6 时再加 |
| TXT | `_acme-challenge` | 由证书签发工具自动写入 | 用 DNS-01 方式签证书时才有 |

国内机房解析到公网 IP 前需完成域名备案。

---

## 6. HTTPS 证书思路

1. **推荐：Let's Encrypt + DNS-01**，用 `certbot` 或 `acme.sh` 申请，得到 `fullchain.pem` 与 `privkey.pem`。
2. 把两个文件放进仓库外的 `deploy/certs/`（compose 已把该目录只读挂到 `/etc/nginx/certs`）。
3. 打开 `deploy/conf.d/default.conf.template` 里被注释的 443 server 块（主站一个、admin 子域一个），填证书路径；把 80 的 `return 301 https://$host$request_uri;` 取消注释。证书需覆盖两个域（多域名 SAN），或给 admin 子域单独一份。
4. `docker compose -f deploy/docker-compose.yml up -d`（nginx 配置变了只需重建 nginx），验证 `https://<域名>/` 正常。
5. 续期：证书到期前重跑签发命令，把新证书覆盖到 `deploy/certs/`，再 `docker compose restart nginx`。建议用 cron 每月检查。
6. 已有商业证书同理，只需放到 `deploy/certs/` 并指向对应文件名；`server_name` 必须与证书域名一致。

---

## 7. 换一台机器照着重搭

1. 新机器安装 Docker Engine 与 Compose 插件，确认 `docker compose version` 可用。
2. 拉代码：`git clone <仓库> && cd <仓库>`。
3. 迁移数据（可选，需保留后台账号、会话、审计、配置、分享与 API key）：
   - 旧机：`docker compose -f deploy/docker-compose.yml exec postgres pg_dump -U $POSTGRES_USER $POSTGRES_DB > dump.sql`
   - 新机起库后：`docker compose -f deploy/docker-compose.yml exec -T postgres psql -U $POSTGRES_USER $POSTGRES_DB < dump.sql`
   - 若不带数据，跳过这步，按第 4 节空库初始化即可。
4. 复制 `deploy/.env` 到新机（口令按需重设；`DATABASE_URL` 的服务名仍是 `postgres`，不用改）。
5. `docker compose -f deploy/docker-compose.yml up -d --build`。
6. 证书文件复制到 `deploy/certs/`，按第 6 节启用 443。
7. DNS 改成新机器 IP，等 TTL 生效后访问验证：前台能查地址、后台能登录、`/api/admin/v1/upstream/health` 返回六源快照。
8. 旧机保留 24 小时观察，再停机下线。

---

## 8. 日志与脱敏复核

- 每次账单查询写一条结构化日志 `bill.query`，字段固定为：`traceId`、`chain`、`addressMask`（前 6 后 4，如 `bc1qab****wxyz`）、`durationMs`、`cacheHit`、`stale`、`upstreamStatus`、`upstreamCalls`。
- 上游熔断打开 / 恢复 / 半开探测失败、重试、故障注入开关各记一条，同样不含地址与 IP。
- 审计日志与会话只存掩码 IP（`ip_masked`，形如 `1.2.x.x`）；前台查询不落库，不导出地址历史。
- 复核命令（在 `LOG_DIR` 所在容器内执行）：

```bash
# 只应看到掩码，不应出现完整地址
docker compose -f deploy/docker-compose.yml exec app sh -c 'grep -o "addressMask\":\"[^\"]*\"" -r $LOG_DIR | head'
# 搜索完整地址（把目标地址贴进去），应为空
docker compose -f deploy/docker-compose.yml exec app sh -c 'grep -r "<完整地址>" $LOG_DIR | head'
# 搜索 IP 形式，应为空
docker compose -f deploy/docker-compose.yml exec app sh -c 'grep -rE "([0-9]{1,3}\.){3}[0-9]{1,3}" $LOG_DIR | head'
```

注意：nginx 访问日志默认记录客户端 IP 与请求 URL（与平台框架层行为一致）。若要求 nginx 也不记录完整地址，可在 `deploy/nginx.conf` 的 server 块里加 `access_log off;`。

---

## 9. 本轮验证边界（如实记录）

| 环节 | 沙箱状态 | 结论 |
|---|---|---|
| 服务端标准构建 `npx nest build` | 已执行 | 通过，产出 `dist/server/main.selfhost.js`、`dist/server/database/init.cli.js` |
| 前端构建 `npx vite build --config vite.config.ts` | 已执行 | 通过，产出 `dist/client`，无平台 SDK 依赖 |
| 前后端类型检查 `npm run type:check` | 已执行 | 见本轮回报 |
| docker / docker compose | 沙箱无 docker | 未实跑，`deploy/Dockerfile`、`deploy/docker-compose.yml`、`deploy/nginx.conf` + `deploy/conf.d/default.conf.template` 仅做到代码就绪 |
| 本地 PostgreSQL | 沙箱无 postgres/psql | 空库建表脚本未在真实 PG 上执行过；已做的是脚本可重复执行的代码复核 |
| 公网出网 | 可用 | 上游数据源可直连（本轮实测 toncenter 200） |

### 上线加固轮（本轮）实测

| 验收项 | 做法 | 结果 |
|---|---|---|
| 空库一键重建 | 用 WASM Postgres（`@electric-sql/pglite`，仅验证依赖，未进生产依赖）执行 `SCHEMA_STATEMENTS` | 第 1 轮 15 条语句建出 6 张表；第 2 轮同一批语句再跑一次无报错、表数仍为 6；再插一行配置后重跑，行数不变（不覆盖数据） |
| dev/prod 配置分叉 | `NODE_ENV=production\|development node -e` 打印 `env` | prod：日志 `log/warn/error`、`debugEndpointsEnabled=false`；dev：多 `debug/verbose`、调试开关 true |
| 限流（同 IP） | 生产态自建进程，同一 `X-Forwarded-For` 请求 33 个不同地址 | 前 30 次 400（非法地址校验），第 31 次起 429，`Retry-After: 60`，文案为「查询太频繁了：同一网络每分钟最多查 30 次，请 60 秒后再试。」 |
| 限流（同地址） | 换干净 IP，同一地址请求 32 次 | 第 21 次起 429，`Retry-After: 3600`，文案为「这个地址查得太频繁了：同一地址每小时最多查 20 次，请 60 分钟后再试。」 |
| 后台不受前台限流 | 同一 IP 连打 35 次 `/api/admin/v1/auth/session` | 35 次全部 401，无 429 |
| robots.txt / sitemap.xml | 生产态自建进程 curl | `robots.txt` 200（`/admin`、`/api/`、`/openapi/` Disallow，`Allow: /bill/`，Sitemap 行取 `SITE_BASE_URL`）；`sitemap.xml` 200，列出首页与三个法律页 |
| 法律页面路由 | 自建进程与预览 | SPA 兜底返回 200 html，页面内容在预览中逐页核对 |
| pg_dump 备份服务 | 沙箱无 docker / 无 psql | 仅代码就绪，脚本逻辑（保留 7 天、失败不删旧文件）未在真实容器里跑过 |

### 后台隔离轮实测（沙箱无真实 DNS，用 Host 头模拟两个域）

生产配置：`SITE_BASE_URL=https://addressbill.com`、`ADMIN_BASE_URL=https://admin.addressbill.com`，自建进程监听 3099，curl 带 `Host:` 头。

| 验收项 | 请求 | 结果 |
|---|---|---|
| 主站不暴露后台页面 | `Host: addressbill.com GET /admin`、`/admin/login` | 404，响应体纯文本 `Not Found`，不含前台壳 |
| 主站不暴露后台接口 | `Host: addressbill.com GET /api/admin/v1/auth/session` | 404，`{"error":{"code":"NOT_FOUND","message":"接口不存在","httpStatus":404}}` |
| www 同理 | `Host: www.addressbill.com GET /admin` | 404 |
| 前台不受影响 | `Host: addressbill.com GET /`、`/api/v1/chain/config` | 200 / 200 |
| 后台子域正常 | `Host: admin.addressbill.com GET /admin/login`、`/api/admin/v1/auth/session` | 200 / 401（不是 404） |
| 子域根路径 | `Host: admin.addressbill.com GET /` | 302 → `/admin/login` |
| 会话 Cookie 域 | 在 admin 子域 `POST /api/admin/v1/auth/login` | `Set-Cookie: btc_admin_session=...; Max-Age=43200; Domain=admin.addressbill.com; Path=/; HttpOnly; Secure; SameSite=Strict` |
| 会话只在子域可用 | 同一 token：admin 子域 200，主站域 404 | 通过 |
| 退出清理带 Domain | admin 子域 `POST /logout` | `Set-Cookie: btc_admin_session=; Domain=admin.addressbill.com; Path=/; Expires=1970...` |
| 自检脚本注入 | 主站 `/` 与后台 `/admin/login` 的 HTML | 主站含 `__ADMIN_COOKIE_ISOLATION__`，后台子域不含 |
| 未隔离环境不受影响 | 不配 `ADMIN_BASE_URL`、`SITE_BASE_URL=http://localhost:3199` | `/admin/login` 200、`/api/admin/v1/auth/session` 401，页面不注入自检脚本 |

未能在真域名下验证：真实 DNS 解析、浏览器对 `Domain=admin.<域>` 的收发行为（用 `Domain` 属性 + 子域/主站两次请求间接证明）、nginx 模板渲染与两个 server 块（沙箱无 docker）、`Secure` Cookie 在 https 下的实际收发。
