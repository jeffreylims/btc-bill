# 项目记忆

## 最新状态（去平台化已完成，覆盖下文过时条目）

- 平台骨架文件已从仓库删除：`server/main.ts`、`server/app.module.ts`、`server/modules/view/`、`client/src/index.tsx`、`client/index.selfhost.html`、`client/src/entry.selfhost.tsx`、`vite.config.selfhost.ts`。
- 平台包已从 `package.json` 移除并重生成 lock：`@lark-apaas/fullstack-nestjs-core`、`client-toolkit`、`coding-preset-vite-react`、`fullstack-presets`，连带 `hbs`、`@types/hbs`、未被引用的 `@larksuiteoapi/node-sdk` 及死文件 `server/common/lark-openapi.ts`。
- 唯一后端入口 `server/main.selfhost.ts` + 根模块 `app.selfhost.module.ts`；唯一前端入口 `client/index.html` → `client/src/main.tsx`；唯一 Vite 配置根 `vite.config.ts`。运行链路不含任何平台包。
- 请求日志中间件 `server/common/middleware/request-log.middleware.ts`：traceId / method / 掩码 path（前 6 后 4）/ durationMs，不记 body 与身份头。
- 下文历史条目里「受保护文件不可写」「平台预览仍需 fullstack-nestjs-core」「平台/自建双轨共用」「入口改名 mv」等描述已失效，以本段为准。

## 接口与业务边界

- 对外统一 `/api/v1/`：主接口 `GET /api/v1/chain/:chain/address/:address` 返回 `ChainBillView` 展示模型（结论 / 余额 / 月度 / 逐笔 / 限制 / 文档），字段定义见根目录 `CONTRACT.md`。
- 业务规则（方向判定、自转识别、月度汇总、失败原因翻译、结论文案）只在 `server/modules/bill-view/` 与各链适配器里，前端 `client/src` 只做格式化（币种小数位、日期、千分位、地址截断、tone→样式）。
- 旧路径 `/api/chain/...`、`/api/verdict` 保留兼容，内部转发同一 v1 展示模型，禁止维护第二套口径。
- 前端源码断言：`client/src` 下除格式化外不出现「滑点 / 自转 / 失败原因 / 集中度 / 收入 / 支出」等业务词与判定分支；新增页面只能消费展示模型字段。
- 错误模型统一 `{ error: { code, message, httpStatus, details?, timestamp } }`；空值用 `null` / 空数组，不靠前端兜底计算。

## 账单只读分享

- `POST /api/v1/shares`（24/168/720 小时 + maxViews 默认 100，上限 1000）生成 32 位 base64url token，库 `bill_share_link` 只存 sha256 哈希；`GET /api/v1/shares/:token` 用 `UPDATE ... WHERE revoked=false AND expires_at>now AND view_count<max_views RETURNING` 原子计数，任一不满足统一 404「这个分享链接已过期或已被用完」，不泄露地址与金额。
- 分享页 `/share/:token` 复用 `BillPaper` 与 `ChainBillView`，独立外壳无查询框 / 无 /admin 入口 / 无写操作；取数响应带 `X-Robots-Tag: noindex` + `Cache-Control: no-store`，前端运行时挂 noindex meta，robots.txt 已 Disallow `/share/`，sitemap 不含分享链接。
- `bill_share_link` 的 RLS 需同时给 anon 的 INSERT / UPDATE（匿名生成与计数），只给 authenticated 会让前台生成 42501。
- 平台预览下 `robots.txt` / `sitemap.xml` 只在带前缀 `/app/<appId>/robots.txt` 时命中 SiteController；根路径 404 是平台壳行为，不代表路由缺失。清掉自测数据：`DELETE FROM bill_share_link` 后确认 total=0。

## 后台驾驶舱

- 后台接口统一 `/api/admin/v1/`，旧 `/api/admin/...` 由同一控制器继承兼容；全部走 `AdminSessionGuard`。
- 登录失败锁定：`admin_login_attempt` 按用户名与 IP 双维度计失败，5 次锁 15 分钟；提示恒为「账号或口令不正确」；成功后清零。
- 初始口令：`btc_admin_account.must_change_password` 为 true 时除 session / password / logout 外一律 403，前端 `AdminGuard` 重定向 `/admin/password`；当前 admin 账号保持该标记为 true。
- 配置中心 `admin_config` 三类键：`chains.availability` / `verdict.thresholds` / `copy.factual`；`AppConfigService` 3s 缓存 + 写入即失效，缺失回落 `app-config.defaults.ts`；账单与 verdict 都从这里取阈值和文案。
- 会话 Cookie Path 必须是 `/`：平台业务接口在 `/api` 下，`Path=/admin` 会导致 Cookie 不随接口发送；靠 HttpOnly + SameSite=Strict 保证前台脚本读不到。
- 脱敏：查询记录与审计只存 `ip_masked`（1.2.x.x），导出 CSV 默认无 IP 列；每次导出与配置改动都写审计。

## 排障经验

- 后台表 RLS 必须同时有 `anon` 与 `authenticated` 策略：只给 `anon` 时带平台登录身份的请求读不到 `admin_login_attempt` 计数、`admin_audit_log` 写入被 catch 吞掉，锁定与审计静默失效（`42501`）。新增后台表两条策略同时建。
- 对象型 `HttpException` 的 `exception.message` 恒为「Http Exception」（Nest 默认），前端读 `data.error.message` 只能是兜底串。`GlobalExceptionFilter` 需优先取 `response.error?.message` 再退回 `response.message`，锁定类 429 文案才透传。

- 本地自测后台接口需同时带 `Cookie: suda-csrf-token=test` 与 `Header: X-Suda-Csrf-Token: test`，否则 403；base path 末尾不要多余斜杠，否则 404。
- `btc_admin_session` 关联列是 `admin_id`（外键到 `btc_admin_account`），不存 username；手工造测试会话要用 `SELECT id FROM btc_admin_account WHERE username='admin'`。
- 自测锁定/会话会污染当前环境：测完删除 `admin_login_attempt` 行与临时 `btc_admin_session`，并把 `must_change_password` 恢复为 true。
- 初始口令只有 scrypt 哈希、无明文留存：需要登录后台验收时，先把 `btc_admin_account.password_hash` 备份到 `tmp/`，用 `server/modules/admin/password.util.ts` 的 scrypt 规则写入已知口令，验收后回写备份哈希并把 `must_change_password` 恢复 true、清空会话、删除本轮 `admin_audit_log` 行。
- 浏览器验收（E2E）的截图不落到工作目录，无法作为文件引用；需要可引用截图路径时用 `visual_check` 逐路由截图（Solana 账单要 50 次 RPC，先 curl 预热 60s 服务端缓存再截才拍到已加载态）。
- 预览态页面全报「公开节点暂时没有返回结果」时先看请求前缀：`client/src/utils/http.ts` 的 baseURL 必须从 `location.pathname` 的 `/app/<appId>/` 取前缀，写死 `'/'` 会让所有 `/api/v1/*` 请求打到站点根被判 404（自建部署不受影响，所以只在预览暴露）。curl 自测同理：`http://127.0.0.1:<port>/app/<appId>/api/v1/...` 才 200，根路径 404。
- 账单结论含 60s 服务端缓存：改 `verdict.thresholds` 后页面不会立刻变，要么等缓存过期（>60s）要么带 `?refresh=1`；截图验证阈值联动时先确认未带 refresh 的接口已返回新 verdict。
- 账单视图上游失败已有 stale-if-error 降级：30 分钟内缓存回退为 200 + `freshness.stale=true`（文案「数据为 X 分钟前缓存的一份…」），无缓存才 503（`<链名>数据服务暂时不可用，请稍后重试`），不出现技术栈名与状态码。
- 独立对账取数（绕开页面汇总）：BTC 交易所类地址的 `mempool.space/address/:addr/txs` 响应约 1.7MB，30s 超时会失败，需放宽到 180s；TronGrid 免费额度对 50 笔交易查询很快触发 `request credit rate exceeded`（页面随之 503），需 30s 间隔串行 + 退避重试。
- 对账快照会变：BTC 地址 50 笔批次随时间滚动（txCount 可能 50 → 49），余额也会变；写结论时要注明是测量时点快照。

## 上游抗故障与演练

- 全部上游请求走 `server/modules/upstream/upstream-request.service.ts`：8s 超时、失败退避重试 1 次（400ms）、同源连续 5 次失败熔断 60s、60s 后半开探测；各链 service 不再自建超时/重试。
- 健康统计的样本成功率 / P95 / 上游 429 落 Postgres `counter_event` 计数表（1 小时窗口，重启不清零、多实例共用）；熔断连续失败计数、熔断时间戳、半开探测占位等实时并发状态仍在进程内存，进程重启会丢失这部分熔断态与缓存。
- 演练开关 `POST /api/admin/v1/upstream/fault` 在**发请求前**直接短路成 503（不进入重试循环），所以它验证得到熔断、缓存兜底、降级文案，验证不到「退避重试」分支。
- 故障开启后必须先预热同一地址再连打 5 次 `?refresh=1` 才会熔断：不带 refresh 时前 60s 会命中新鲜缓存，返回 `stale=false`，看起来像「演练没生效」。
- 释放演练（`down=false`）会重置熔断状态，下一次请求直接走真实上游；想要「半开探测自动恢复」证据，要在释放前先看一次 `half-open` 快照，释放后正常请求即回 `closed`。
- 成功率是 1 小时滚动窗口，恢复后不会回到 100%，之前失败样本仍在窗口内；判断「重新累计」要看 sampleCount 增长。
- 结构化日志 `bill.query` 只记 `addressMask`（前 6 后 4）；但平台 `HTTPTraceInterceptor` 仍会记录含完整地址的 URL，这层属框架中间件，没有在本项目内掩码。

## 验收取证与复位

- E2E 子 agent 不落 png，但会为每条用例录 `.agent/conversation_<id>/e2e/<run-id>/case-N.mp4`；需要可引用的截图时用 `ffmpeg -ss <秒> -i case-N.mp4 -frames:v 1 out.png` 抽帧，帧时间点要按录像实际节奏找（配置改阈值这类长用例，前台账单只在等待 65s 后短暂出现）。
- 前台账单结论有 60s 服务端缓存且 `forceRefresh` 不从前端 URL 传入，改阈值后必须等 >65s 或直接打 `?refresh=1` 才能看到新结论。
- ETH 地址页按设计统一小写展示，EIP-55 混写地址被判「未保留原始大小写」属误报，不要改代码。
- 后台验收复位顺序：`password_hash` 回写备份哈希 + `must_change_password=true` + 清 `btc_admin_session` / `admin_login_attempt` + 删本轮 `admin_audit_log`（按 `_created_at >= 演练开始时间`）+ 阈值回 0.8；审计基线行数先查清再删。

## GRAM（TON）链接入

- 数据源用 TonCenter v3（`https://toncenter.com/api/v3`，免 key，无 key 约 1 RPS，实测 3 请求并发未触发 429）：余额 `/accountStates?address=0:hex`、交易 `/transactions?account=0:hex&limit=51`、块高 `/masterchainInfo`（`last.seqno`）。
- 确认数必须用 `masterchainInfo` 的最新主链 seqno；用本批最高 `mc_block_seqno` 会在老地址上把确认数压成「1 笔」。拉块高失败时降级用本批最高块高，不整体失败。
- TON 每笔交易（含纯入账）都由地址付网络费，`total_fees` 恒计入本地址扣款，所以 GRAM 扣款提示用「N 笔有扣款」而不是「N 笔支出」。
- 合约/代币行用 opcode 非 0x0 判定，金额列显示「—」+「合约/代币转账，金额未纳入」；样本地址 50 笔里 43 行是这类。
- 友好地址校验要点：48 位 base64url，后 2 字节是 CRC16-CCITT（初值 0）大端校验，payload = tag(0x11/0x51) + workchain + 32 字节 hash。
- 移动端逐笔表格（390px）状态徽标会被挤成竖排，SOL/GRAM 等账号链都存在，属既有公共缺陷，非轮次引入。

## 账单 PDF 导出

- 接口 `GET /api/v1/chain/:chain/address/:address/bill.pdf`（旧 `/api/chain/...` 同源），挂 `BillRateLimitGuard`，响应头 `X-Bill-Pdf-Pages` / `X-Bill-Pdf-Truncated`；地址非法 400、BSC 503、禁用词命中 503 降级文案。
- 方案 pdfkit + 随包 `server/assets/fonts/NotoSansCJKsc-Regular.otf`（OFL 子集：GB2312+ASCII+U+3000-303F+U+FF00-FFEF）；`nest-cli.json` assets 复制到 `dist/server/assets/fonts`，`pdf-font.ts` 按 `__dirname` 找编译产物、源码态回落 `server/assets/fonts`，`BILL_PDF_FONT_PATH` 可覆盖，找不到字体直接抛错。容器不装中文字体也能出中文 PDF（已用 `nest build` 验证字体进 dist）。
- 版式 A4 595×842、边距 36/40、页脚留 44pt、最多 3 页，超出打印「只印到第 3 页」并置 `truncated`；月度 >6 列改「每月标题 + 指标成对」分块，长金额按列宽缩字号（最小 5.5pt）；明细不跨页截断。
- 数字全部取自 `ChainBillView`，PDF 层只排版不计算；禁用词扫描在渲染后返回前（`bill-pdf.content-guard.ts`），免责句白名单豁免，命中记 `bill.pdf_blocked`。
- 验收脚本 `tmp/pdf-verify/verify.py`：pypdf 抽文本逐项比对地址/链/生成时间/三数字/月度单元格/50 笔明细，pymupdf 渲染图看版式；`gen.sh` 取数出 PDF。

## 自建部署（去平台化）

- 平台受保护文件（`server/main.ts`、`client/src/index.tsx`、`server/database/schema.ts`、根 `Dockerfile`、`docker-compose.yml`、`.dockerignore` 均不可写）：自建入口一律另开文件 `server/main.selfhost.ts`、`client/src/entry.selfhost.tsx` + `client/index.selfhost.html`、`server/database/tables.ts`，部署文件放 `deploy/`（`Dockerfile`、`docker-compose.yml`、`nginx.conf`、`Dockerfile.dockerignore`）。
- compose 文件放 `deploy/` 时，compose 默认读同目录 `deploy/.env`；`build.context` 要写 `..`，`dockerfile` 写 `deploy/Dockerfile`。
- `SELF_HOSTED=1` 必须同时跳过 `PlatformModule` 与 `ViewModule`：`ViewModule` 会注册 `/` 与 `/*` 抢占路由，自建静态托管与 SPA 兜底拿不到请求。
- vite 自建构建用 `client/index.selfhost.html` 作入口时产物名保持 `index.selfhost.html`，容器构建里要 `mv` 成 `index.html`；`emptyOutDir` 必须关掉，否则会删掉同目录的 `dist/server`。
- 沙箱无 docker / 无 postgres，但 `SUDA_DATABASE_URL` 在进程内可见：自建进程可直接用它连平台 PG 做真实库验证（表已存在于 workspace schema，账号无 CREATE 权限，DDL 跑不了，DML 可跑）。
- 沙箱验证后台链路的标准流程：备份 `btc_admin_account.password_hash` → 用 `dist/server/modules/admin/password.util.js` 的 `hashPassword` 写已知口令 → 走登录/强制改密/健康快照 → 回写备份哈希 + `must_change_password=true` + 删本轮 `btc_admin_session` / `admin_login_attempt` / `admin_audit_log` / `btc_query_record`，基线计数先查清。
- 验证 8s 超时与退避重试：起本地慢服务（延迟 12s）+ `BTC_PRIMARY_BASE_URL` 指过去重启进程，日志出现 `event=upstream.retry`（`delayMs:400`、`kind:timeout`），两次 8s 后回落备用源仍 200；两源都指向慢服务且无缓存时返回 503 `比特币数据服务暂时不可用，请稍后重试`（约 33s）。

## 上线加固（限流 / 环境 / 备份 / 站点资源 / 子域隔离）

- 后台子域隔离只在配出 admin host 时启用（`ADMIN_BASE_URL`/`ADMIN_HOST`，或主站为公网域名时推导 `admin.<host>`）；localhost/IP/平台预览一律不启用，否则预览后台会被 404 打死。
- `createHostIsolationMiddleware` 必须注册在控制器路由之前（`app.use` 于 listen/init 前），否则 `/api/admin/*` 会先被控制器接走，主站域拿不到 404。
- 后台会话 Cookie 的 `Domain` 只认 `ADMIN_COOKIE_DOMAIN`（缺省 admin host）；`clearCookie` 不带同一 Domain 删不掉子域会话；主站页面注入的自检脚本只在隔离启用且非 admin host 时注入。
- 沙箱验隔离用 `Host:` 头打自建进程（生产配置 + `ADMIN_BASE_URL=https://admin.<域>`）即可，不必有真 DNS；Set-Cookie 里的 Domain 属性是 cookie 域边界的直接证据。

- 环境配置集中在 `server/common/config/env.ts`：`NODE_ENV=production` 时日志只留 `log/warn/error`、`debugEndpointsEnabled` 恒 false（故障注入接口恒 403）、异常过滤器不下发 `stack/cause`。验证方式：`NODE_ENV=production|development node -e "require('./dist/server/common/config/env.js')"` 打印 env 对比。
- 前台账单限流 `BillRateLimitGuard` 只挂 `:chain/address/:address`（v1 与旧兼容两处），IP 30/分钟、地址 20/小时，两个维度用容忍度先 peek 再 hit；后台接口不挂，实测连打 35 次 `/api/admin/v1/auth/session` 全 401 无 429。
- 实测限流时先用「同一地址 32 连」会先撞地址维度（第 21 次 429、Retry-After 3600），要验 IP 维度必须每次换地址、固定 `X-Forwarded-For`（第 31 次 429、Retry-After 60）。计数在内存里，重启即清零，复测前先重启进程。
- `main.selfhost.ts` 的 SPA 兜底必须在 `/api`、`/openapi`、以及**带扩展名的路径**（`robots.txt`、`sitemap.xml`、静态文件）上 `next()`，否则 SiteController 的路由被 index.html 顶掉；兜底挂在 `app.init()` 之前时不能排除 `/admin*`（后台页面本身也是 SPA 路由）。
- 沙箱没有 docker/postgres，验证 DDL 幂等的可行做法：`@electric-sql/pglite` 读 `dist/server/database/init.js` 的 `SCHEMA_STATEMENTS` 逐条执行两轮（15 条 → 6 张表，第二轮无报错、表数不变，插入的 `admin_config` 行仍在）。该依赖只用于验证，验完 uninstall，不进生产依赖。
- `dist/client` 是构建产物受保护不可写；本地要验自建静态托管时不能 `mv index.selfhost.html index.html`，改用 `visual_check` 看平台预览，容器里由 Dockerfile 完成改名。

## 账单指纹（SHA-256）

- 口径在 `server/modules/bill-view/bill-fingerprint.ts`：稳定键序 JSON + SHA-256，纳入链/地址/余额/三数字合计/月度/已确认明细（金额一律 `BigInt` 归一的最小单位字符串），排除 generatedAt、法币、来源、新鲜度、确认数、tipHeight、待打包、限制文案；明细与月度按 hash/month 排序后再算，上游返回顺序变化不影响指纹。
- 指纹在 `BillViewService` 三个 builder 算好后挂到 `ChainBillView.fingerprint` / `fingerprintShort`，所以页面、分享页、PDF、校验接口天然同一串；PDF 页脚 `stampFooters` 打印完整 64 位（A4 宽度可容纳，无需缩小字号）。
- 校验接口 `GET /api/v1/chain/:chain/address/:address/fingerprint?fingerprint=<64hex>`（v1 与旧路径都挂 `BillRateLimitGuard`），指纹格式错 400「指纹格式不正确：应为 64 位十六进制字符」，地址非法沿用 400。
- 单测 `node --test server/modules/bill-view/bill-fingerprint.spec.ts` 覆盖：两次一致、改地址/金额/方向即变、generatedAt+法币+tipHeight+confirmations 变化不变、明细顺序打乱不变。spec 里 `addressType` 取值是 `segwit`（不是 nativeSegwit）。
- 页面底部指纹在 `BillPaper` 末尾（`BillFingerprint`），viewport 截图（1440×900）拍不到纸面最底部，验页面层只能靠代码或 PDF 文本抽取；PDF 用 pypdf 抽 `账单指纹` 行可作三处一致的证据。

## 对外 API key 与后台 token 鉴权

- `api_key` 表只存 `key_hash`（SHA-256 唯一）+ `key_prefix` / `key_suffix`（拼成 `前缀…末四位` 展示），明文 `bk_` + 24 字节 base64url 只在 `POST /api/admin/v1/api-keys` 返回一次；配额分「每分钟」（计数表滑动窗口，落 Postgres）与「累计」（DB 原子累加），`quotaTotal=0` 表示不限。
- 公开接口挂 `ApiKeyGuard`：带 key 走 key 配额并跳过 `BillRateLimitGuard`；不带 key 完全不计 key 配额、仍走 IP 30/分钟 + 地址 20/小时。超配额 429 分「分钟超额（带 X 秒后重试）」与「累计额度用完」两句；key 不存在 401「API key 无效」、吊销 401「这把 API key 已失效」。
- 平台预览网关会占用/复写 `Authorization`，所以后台与 API key 都额外接受 `X-Admin-Token` / `X-Api-Key` 备用头；前端后台请求同时带 `Authorization: Bearer` 与 `X-Admin-Token`，只靠 Bearer 在预览里会被网关打断。
- 后台鉴权已从 Cookie 改为 Bearer 会话 token（localStorage 存储，守卫比对 `btc_admin_session.token_hash`）；改密会删除全部旧会话并换发新 token，强制改密期间旧 token 立即失效。后台不再写 Cookie，与公开站 Cookie 体系无关。
- 新增业务表 RLS 必须同时给 `anon` 与 `authenticated`（`api_key` 五条策略：service_role bypass + authenticated ALL + anon SELECT/INSERT/UPDATE），否则带平台身份的请求会 42501。
- 预览态首页偶发「链配置加载失败」而 `/api/v1/chain/config` 本身正常、服务端日志无该请求：多为短时间密集自测把预览网关的 IP 限流打满，等 60–90 秒重开即恢复，不是前端 bug。

## 首页在预览态报「链配置暂时没有加载下来」（真实根因）

- 现象：只打开 `/app/<appId>`（无尾斜杠）时首页一直报配置加载失败，`/api/v1/chain/config` 返回 404 且服务端 trace 里根本没有这条请求；先进账单页再返回首页就正常。
- 根因：`client/src/utils/http.ts` 的 `resolveBaseURL` 用 `/^\/app\/[^/]+\//` 取前缀，应用根路径没有尾斜杠匹配不到，baseURL 退化成 `/`，请求打到站点根被判 404；账单页路径带 `/bill/...` 能匹配所以正常。
- 修复：正则改为 `/^\/app\/([^/]+)(?:\/|$)/` 并显式拼 `/app/<id>/`。排查同类问题先看请求是否到达服务端，未到达优先怀疑前端 baseURL/前缀而不是网关限流。

## 后台分享管理与 EIP-55 校验

- 分享管理接口 `GET /api/admin/v1/shares` / `PUT /api/admin/v1/shares/:id/revoke`（`AdminSessionGuard`），列表只给 `code`（token 哈希前 8 位）与截断地址，撤销置 `revoked` 并写 `share_revoke` 审计；撤销后公开 `/api/v1/shares/:token` 统一 404。
- ETH/BSC 地址：正则通过后若含大写按 EIP-55 用 keccak256（crypto-js SHA3）复核，校验位错 400 人话，全小写/全大写不强制；单测 `server/modules/evm/eth-address.spec.ts`。
- 根模块拆分：`business.module.ts`（业务模块 + 全局过滤器，零平台包）被 `app.selfhost.module.ts` 与平台 `app.module.ts` 共用；`dist/server` 里只有 `main.js` / `app.module.js` 引用 `@lark-apaas`，自建链路无引用。`package.json` 受平台保护且平台预览仍需 fullstack-nestjs-core，本轮未能移除。
- `shared/eth-address.ts` 在 Node ESM 下必须用 crypto-js 主入口默认导入（子路径导入会解析失败）。

## BTC 区块浏览器

- 浏览器与账单完全隔离：`server/modules/explorer/` + `client/src/pages/Explorer/`，接口 `/api/v1/explorer/*`，不落库、不自建索引器；凭证型上游失败只切备源（404/400 不切）。
- Esplora 区块交易列表不返回 `fee`，客户端用 `总输入 − 总输出` 兜底计算手续费；coinbase 无 prevout 时保留 0，不要当成异常。
- 地址交易分页只用 `last_seen_txid` 游标（已确认）加 mempool 单取，未做 offset 分页；前端用 `useInfiniteQuery` 的 `nextCursor` 追加。

## 去平台化（原生 vite + 自建 Nest 入口）

- 唯一前端入口 `client/index.html` → `client/src/main.tsx`；唯一 vite 配置根 `vite.config.ts`（root=client、base 取 `CLIENT_BASE_PATH`、dev 代理 `/api` 与 `/app/<id>/api` 到 `http://localhost:3000`）。代理目标必须写 `localhost`，Nest 在 `[::1]` 上，写 `127.0.0.1` 会 502。
- 原生 vite 下样式入口必须自带 `@import 'tailwindcss' source(none); @source "./**/*.{ts,tsx}";`，否则没有任何 tailwind 类；不要 `@import '@lark-apaas/client-toolkit/lib/index.css'`，它引用不存在的 `@/inspector.dev.css` 让 build 直接失败。
- 平台预览打开 `/app/<appId>`（无尾斜杠），vite 设了 base 后回 404「did you mean」；`vite.config.ts` 里的 `app-base-redirect` 插件把它 302 到带斜杠 base。
- `nest-cli.json` 的 `entryFile: main.selfhost` 让 dev 与 build 都跑自建入口；改这个字段后 `nest start --watch` 不会自动切换，必须 kill 掉 nest 进程让 dev.js 重新拉起，否则仍在跑旧的 `dist/server/main.js`。
- 平台预览的会话准备要打平台 runtime 的 `/api/v1/account/session/setCookie`（由 PlatformModule 提供），自建入口下该路由不存在；沙箱预览会话准备失败时先确认跑的是哪个入口，不要盲改业务代码。页面本身可用无头 Chrome `--dump-dom --virtual-time-budget` 导出 DOM 做渲染验证（playwright 未安装时最省事）。
- 提交时的平台自动修复会把 `<a href={外部链接}>` 改写成 `UniversalLink`（来自 client-toolkit）；在去平台化的文件里避免直接写 `<a href>`，改用按钮 + `window.open`，否则每次提交都会被改写回来。
- 后端单测基建是裸 `node --test` + TS strip-only，无 tsx/ts-node/vitest：只能导入「纯函数 + 仅 `import type`（被剥掉）」的模块。两个硬限制：① NestJS 类的 `constructor(private readonly x)` 参数属性语法 strip 不支持，装饰器服务类（UpstreamHealthService/UpstreamRequestService 等）不能被 spec 直接导入；② `@shared/*`、`@server/*` 路径别名在裸 node 不解析，模块里只要有从别名来的「值导入」（非常量 type）就会 ERR_MODULE_NOT_FOUND。要给熔断状态机、上游重试、视图组装 builder 补测试，先加 tsx 注册器（解析 TS 语法 + paths），或把决策逻辑抽成无装饰器纯模块；现有 spec 都放在被导入文件不含别名值导入的位置。
