# LongTail Radar — 精品化全量复检记录（RECHECK）

复检时间：2026-12-05（CST 20:47–21:1x），照 TapeOut 第 8 轮标准执行。
对象：Solana Long Tail Hackathon（CoinGecko × Superteam Earn），Trading & Financial Markets 赛道。
官方截止 2026-12-16 07:59 CST，内部死线 12-14。表单字段口径以
`~/workspace/bounty-scan5/LONGTAIL-FORM-PRECHECK.md`（2026-12-05 预检，2 轮）为准。

---

## 第 1 轮（2026-12-05 20:47 CST）：提交材料完整性——按预检 7 字段逐项对表

| # | 表单字段 | 状态 | 证据 / 缺口 |
|---|---|---|---|
| 1 | Public GitHub repository | ✅ | https://github.com/ZhangHaozhi001/longtail-radar ，GitHub API 实测 `private:false, visibility:public`，pushed_at 2026-12-01T21:19Z；本轮修复推送后另有新 commit（见第 4 轮） |
| 2 | Demo video ≤3 min（YouTube/Loom/X 公开链接） | ⚠️ 成片已有、**未上传** | `demo-video.mp4` 已于今日 12:17 CST 产出并通过建造方校验；本轮独立复验见第 4 轮。**缺口：尚未上传到 YouTube/Loom/X 拿公开链接**——属提交动作（需号主账号），非备料缺口；内部死线 12-14 前必须办 |
| 3 | Project name + one-line pitch | ✅ | README 首行成稿，与仓库 description 一致（API 实测逐字对上） |
| 4 | CoinGecko API 的作用 | ✅ | README「How the CoinGecko API is used」整节成稿，浓缩即可填 |
| 5 | How Solana is used | ✅ | README「How Solana is used」整节成稿；机制经第 3 轮源码+链上直读核实 |
| 6 | Team X handles | ✅ | @0xMogul |
| 7 | CoinGecko 反馈（选填） | ⏳ | 填表时现写，不构成卡点（口径同预检） |

仓库卫生：`.env` 被 `.gitignore` 覆盖且未被 git 跟踪（实测），API key 未入库；工作区在本轮前干净（仅视频产物未跟踪）。

**软缺口（评委视角）**：无在线 demo 链接——表单不要求、官方口径是评委按 README 跑；README Quick start 完整。此项维持预检结论：不补部署、不误死线。

---

## 第 2 轮（2026-12-05 20:5x CST）：仓库与功能实测

- GitHub 仓库公开性：API 实测 public（见第 1 轮）。README 内链：两张截图
  `screenshots/01-perp-radar.png`、`02-stocks-and-tail.png` 均在仓内存在；
  Quick start 的 clone 地址与 git remote 一致；配置表与 `.env.example` 逐项对上。
- 本地端到端跑服（`node server.mjs`，.env = 公共 RPC + Analyst key）：
  - 12:07 UTC 今日视频建造时同代码构建成功（55 perp 行 / 71 Drift / 100 股票 /
    203 长尾，capture-meta 与成片帧为证）。
  - 本轮复跑时沙箱出口严重降速（单请求 45–180 秒，AGENTS.md 有同类记录），
    构建先后死在两处超时：Drift subscribe 90 秒、CoinGecko fetch 45 秒×3。
    **当场修复**：`src/drift.mjs` 默认超时 90s → 180s；`src/coingecko.mjs`
    单次 fetch 超时 45s → 90s（仍保留 3 次重试+退避）。修后复跑越过两处原
    卡点，但仍被出口拖死在后续请求（`fetch failed`），服务器按自身设计
    每 30 秒自动重试。结论：**当前沙箱网络下端到端构建暂不可完成，属环境
    降速、非代码缺陷**；两个数据源今日均已分别直读成功（见第 3 轮），
    且同代码今日 12:07 UTC 构建成功有实证。超时放宽本身对评委用公共 RPC
    的慢速环境也是真实鲁棒性改善。
- 面板渲染：public/ 为无构建步骤的静态页，app.js 直接渲染 /api/radar JSON；
  视频帧即渲染实证（第 4 轮）。

---

## 第 3 轮（2026-12-05 20:5x–21:0x CST，重点）：数据口径核实——Drift 侧「实时」声称

**起因**：视频建造方报告 Drift mark/资金费与 README 12-01 截图一致、疑似
环境返回固定状态。本轮独立对账（零结论对账：不采信建造方转述，自己直读）。

**证据链**：

1. `docs/sample-radar.json`（2026-12-01T21:10:50Z 构建）：BTC-PERP
   oraclePrice = 68118.628437，fundingRatePerHourPct = −55.7335166，
   markPrice = 68072.402196，OI = 17,467,574.74。
2. 视频帧 f2（2026-12-05T12:07Z 构建）：BTC mark $68,072.4、funding/hr
   −55.7335%、OI $17.5M——与 12-01 样本**全精度一致**；PAXG/ETH/BNB/TAO
   mark 与 funding 逐行同值。同一帧 CoinGecko 现货是活的（BTC $43,116.88）。
3. 本轮链上直读（绕过 SDK subscribe，纯 HTTPS `getAccountInfo` + anchor
   IDL 解码，脚本存 `video-assets/drift-direct.mjs`，PDA 与 SDK
   `getPerpMarketPublicKeySync` 交叉核对一致）：
   - 12:56Z（slot 477,785,175）：BTC-PERP 账户 `lastOraclePrice` 原始值
     = 68,118,628,437（= $68,118.628437）、`lastFundingRate` 原始值
     = −557,335,166（= −55.7335166%/hr）——与 12-01 样本**逐原始单位相等**；
     账户 sha256 = ebf8fefe…a2ade08de。
   - 13:04Z（slot 477,787,905，slot 已推进 2,730）：同一账户 sha256
     **逐字节不变**，两字段原始值不变。
4. 对照：CoinGecko 侧今日两次构建间现货真实变动（BTC $43,116.88 →
   $43,041.99，时间戳 12:07:01Z → 12:08:40Z，见成片第 6 段前后帧）。

**结论**：本沙箱可达的 Solana RPC 端点对 Drift 程序账户返回的是**冻结的
快照状态**（slot 推进、账户字节不动），快照时点不晚于 12-01 21:10Z；
真实主网上 `lastOraclePrice` 逐 slot 更新、`lastFundingRate` 至少逐小时
更新，跨 4 天逐原始单位相等在真实环境不可能发生。代码本身无硬编码、
无跨构建缓存（server 只缓存最近一次构建结果，每次 refresh 全量重读
两源），机制声称（直读主网 Drift 账户）属实；**失真的只是本沙箱端点
返回的数据**，其副作用是捕获物里 basis/funding 呈现真实环境不可能出现
的极端值（BTC basis +57.88%、funding APR −488,225.6%）——这是评委最
可能质疑「数字造假」的点，必须主动披露。

**据此落的口径修复**（已改 README，见第 4 轮）：
- README「Notes & limitations」新增第一条 **Data provenance of the
  captures in this repo**：明说本仓全部捕获物（截图/sample/视频）产自
  RPC 端点返回陈旧快照的沙箱、给出 BTC-PERP 两字段跨 4 天同值这一可
  核查实例、说明极端 basis/funding 由此而来、代码读路径为标准主网
  读法、sample 保持原样因为它是对端点返回的忠实捕获。
- 标题行 pitch「read live from Solana mainnet」保留：它描述的是读取
  机制（每次构建实时经 RPC 读主网账户），与新增披露合读不构成夸大；
  表单字段 3 填表时同此口径。
- README「created on 2 December 2026」经核**无误**：仓库 commit
  fe876cb 为 2026-12-01 21:14 UTC = CST 12-02 05:14，与文中日期（CST）
  一致，且在官方建造窗口（12-01 起）内。不改。

**视频影响评估**：第 6 段字幕原文只声称「账户被重读、看时间戳与*现货*
价格变化」——与画面事实逐字吻合（Drift 值在前后帧确实未变、字幕也没
声称它变），第 3 段「computed live」指派生值实时计算，属实。**结论：
视频字幕无需重剪**；VIDEO-SCRIPT.md 已加 provenance 注记存档，
README 披露与视频合读口径一致。

---

## 第 4 轮（2026-12-05 21:0x CST）：视频终审 + 查重 + 修复推送

**视频终审**（独立于建造方报告复验）：`demo-video.mp4` ffprobe 实测
172.000 秒（≤180 硬限、落在 2:30–2:55 目标带）、1920×1080、H.264、
30fps、无音轨、3,586,978 字节；ffmpeg 全片解码退出码 0。抽帧目检
f2/f6：字幕与 VIDEO-SCRIPT 定稿一致、段序与脚本表一致；第 6 段前后帧
时间戳与现货价变化属实（见第 3 轮证据 4）。与产品现状一致性：画面
数据口径已由 README 新披露覆盖，无新增失真点。**判定：成片可交，
只差上传公开链接（第 1 轮缺口）。**

**查库查重**：
- 赛事侧：Superteam 提交在截止前不公开，无法枚举同赛道对手条目，
  如实记为不可查；赛道官方页把「Funding and basis monitor」本身列为
  官方推荐选题 #3，概念撞题是官方预期之内，拼的是执行。
- GitHub 侧近似竞品：`Smurfetc/perp-funding-radar`（跨所 CEX 资金费
  雷达：Hyperliquid/Backpack/Aster/Orderly/Binance/Bybit 六所 API、
  Python CLI + SQLite、按各所结算周期校正年化）——机制差异明确：
  对方不碰 Solana 链上数据、无 CoinGecko、无代币化股票与生态长尾
  面板、非同赛事作品（仓库早于本赛事）。本作差异点：CoinGecko 现货
  （含 tokenized-stock 与 solana-ecosystem 两类目）× Drift 永续账户
  **链上直读**的同屏 join + basis 派生。未发现同赛事同主题雷同仓。
- 自有仓查重：本仓与作者 PerpDesk（另一赛事 devnet 交易终端）关系
  已在 README provenance 节主动披露（不同仓、不同代码，仅 SDK 熟悉
  度迁移），口径在案。

**本轮已修复并推送**：
1. README 新增数据来源披露条（第 3 轮口径）。
2. `src/drift.mjs`：fetchDriftPerps 默认超时 90s → 180s。
3. `src/coingecko.mjs`：fetch 单次超时 45s → 90s。
4. VIDEO-SCRIPT.md 加 provenance 注记（video-assets 未纳入 git 跟踪，
   仅本地存档）；本 RECHECK.md 入仓。

**剩余事项（非本轮可闭环）**：
- 视频上传 YouTube/Loom/X 拿公开链接 → 填表字段 2（号主账号动作，
  内部死线 12-14）。
- 提交时顺手核 Superteam 档案领奖钱包 = 5W61…kkS3Do（只收款地址）。
- 沙箱出口恢复后可补跑一次端到端构建留档（非提交前置条件：今日
  12:07 UTC 构建成功实证 + 两源直读实证已在案）。

**复检状态：共 4 轮 / 第二遍换角度查了链上账户原始字节与 slot 推进的
对照（不采信转述、自己直读解码）/ 最后一轮改了 README 披露口径与
两处超时鲁棒性，视频与查重无可改**

## 第 5 轮（2026-12-05 21:5x CST，视频上传回填）

- 演示视频已由号主上传 YouTube：https://youtu.be/xI8z10TA1-8
  （成片 demo-video.mp4，172 秒 ≤3 分钟硬限、1920×1080、H.264、无旁白英文字幕烧录）。
- 链接核验（本轮独立实测）：经出口代理 curl 跟随跳转打开，HTTP 200；
  页面标题实测「Longtail Radar — Funding & Basis Monitor for Solana
  Long-Tail Perps and Tokenized Stocks - YouTube」，与号主填写标题
  一致；无登录态可公开访问，满足表单字段 2「viewable by anyone
  with the link」口径。
- 回填：bounty-scan5/LONGTAIL-FORM-PRECHECK.md §2 字段 2 状态改
  ✅ 已备、§4 结论改「备料全齐」；IN-FLIGHT.md Long Tail 条目同步。
- 剩余事项：只剩登录态交表（内部死线 12-14），交表时核 Superteam
  档案领奖钱包（默认只收款地址 5W61…kkS3Do）。

**复检状态：共 5 轮 / 本轮换角度以无登录态 curl 直开链接核标题与
可达性（不采信转述）/ 最后一轮无可改**

## 第 6 轮（2026-12-05 22:26–22:33 CST，正式提交）

- **提交成功**：由我方浏览器在 Superteam Earn 提交成功，listing =
  「Long Tail: Trading & Financial Markets with Coingecko Data」，
  账号 haozhi 本就登录、无验证码步骤。
- **双信号核对**（零结论对账，不采信单一提示）：① 成功弹窗原文
  "Submission Received!"；② 提交按钮由 Submit 变为 **Edit
  Submission**、该 listing 提交总数 **104 → 105**。两路信号一致，
  提交落地确认。
- **领奖钱包差异（如实记录）**：Superteam 的领奖钱包是**平台内置
  Earn 钱包**（缩写 GJSR...6mdk，Privy 托管），**不是**第 5 轮预设的
  默认只收款地址 5W61…kkS3Do。**处置口径**：未作任何修改——中奖后
  奖金先到该内置钱包，再 Withdraw 转出到自有地址即可；提醒后续
  核奖时按「内置钱包余额」口径查，别按 5W61 地址查不到就误判未到账。
- 官方截止 2026-12-16 07:59 CST 前仍可 Edit Submission 修订；
  结果公布 2026-12-22。

**复检状态：共 6 轮 / 本轮换角度以弹窗+按钮状态+提交计数三路信号
交叉核对提交落地，并直读平台钱包口径纠正第 5 轮预设 / 最后一轮无可改**

## 第 7 轮（2026-12-05 22:37–22:4x CST，精品级深度复检：评委视角逐项实测）

方法：不采信 README/表单自证，逐项读源码常量、grep 全仓、curl 直测
仓库与视频、ffprobe 复测本地成片。

**逐项实测结果**：

| # | 核查项 | 结果 |
|---|---|---|
| 1 | 仓库公开性 | ✅ GitHub API 实测 `private:false`；网页 curl（-m 270 长超时）HTTP 200。注：短超时首测因出口降速回 000、长超时复测 200，属本机网络、非仓库问题 |
| 2 | Drift 超时 180s | ✅ `src/drift.mjs` `timeoutMs = 180_000` 默认值属实 |
| 3 | CoinGecko 超时 90s | ✅ `src/coingecko.mjs` `AbortSignal.timeout(90_000)`，3 次重试+退避属实 |
| 4 | 无硬编码/无跨构建缓存 | ✅ grep 样本值（68118/68072/55.733 等）在 src/server/public/snapshot 零命中；server 仅内存缓存最近一次构建、每次 refresh 全量重读两源。README 披露条措辞与代码一致、无说过头：极端值成因、BTC-PERP 两字段跨 4 天同值实例、sample 保持原样理由均与第 3 轮链上直读证据吻合 |
| 5 | 表单「/coins/markets 三类调用」 | ⚠️ 宇宙数属实（tokenized-stock / solana-ecosystem / global 三类），实际 HTTP 调用为 4 次（global 分 pages 1–2 两页，`src/radar.mjs`）；README 表格与 sample 的 sources 字符串均写 pages 1–2，一致 |
| 6 | 表单「60 秒内存缓存」 | ❌ **与代码不符**：全仓无 60s 常量；实际 `server.mjs` `REFRESH_MS` 默认 180_000ms（180 秒，`.env.example` 同值），内存缓存属实但时长是表单所称 3 倍。README 原文只写「one build per refresh interval」未写错，但未点名 180s——本轮已补明（见修复 3） |
| 7 | 表单「API key 不到浏览器」 | ✅ key 仅在 `src/coingecko.mjs` 服务端以 `x-cg-pro-api-key` 头附加；`public/app.js` 只 fetch `/api/radar`、`/api/refresh` 两个服务端聚合接口；`.env` 未被 git 跟踪（ls-files 仅 `.env.example`） |
| 8 | 表单「只读 DriftClient、无钱包无签名」 | ⚠️ 只读/无签名属实（全仓 grep 无 sign/sendTransaction；`Keypair.generate()` 一次性钱包从未注资）；但「无钱包」措辞与代码不精确：代码确有 throwaway 钱包对象，README 写的是「throwaway, unfunded wallet」——README 口径准确，表单口径略夸 |
| 9 | README 两节 vs 表单两段对读 | pitch 实质一致（README 破折号版 vs 表单括号版）；CoinGecko 节端点/类目与表单一致；不一致点即 #6、#8 及 #10 |
| 10 | 表单「tokenized stocks (xStocks/bStocks categories)」 | ⚠️ 易误读为两个 CoinGecko 类目；实际只有一个类目 `tokenized-stock`（xStocks/bStocks 是其中的发行系列），README 表述准确 |
| 11 | 视频公开性与标题 | ✅ curl youtu.be 短链 HTTP 200；YouTube oEmbed 实测标题「Longtail Radar — Funding & Basis Monitor for Solana Long-Tail Perps and Tokenized Stocks」、作者 Haozhi Zhang，无登录可达 |
| 12 | 视频时长 172 秒 | ✅ 本地成片 ffprobe 本轮复测 duration=172.000s、1920×1080、H.264、30fps、3,586,978 字节（与第 4 轮一致）；oEmbed 不提供时长，时长依据 = ffprobe 实测 + VIDEO-SCRIPT 目标 172s 记录 |
| 13 | Drift 账户数口径 | ⚠️ README 原写「all ~86 perp market accounts」无出处：sample 实测 `driftPerps: 71`（过滤后返回数）。本轮已删数字（见修复 2） |
| 14 | 源码注释一致性 | ❌ `src/coingecko.mjs` 头注释写 global「pages 2-3」，与实际调用 pages 1–2（radar.mjs/README/sample 三处）矛盾——陈旧注释，本轮已修（见修复 1） |
| 15 | 派生公式 | ✅ basis=(mark−spot)/spot、funding APR=hourly×24×365（drift.mjs + radar.mjs）与 README/表单一致；bulk loader 3_600_000ms=1h 与 README「one-hour cadence」一致 |

**本轮已直接修复并推送（仓库侧）**：
1. `src/coingecko.mjs` 头注释：global 页码 2-3 → 1-2，并改注其用途为两类目之外的现货参考（与 radar.mjs/README/sample 对齐）。
2. README Solana 节：删去无出处的「~86」账户数，改「all perp market accounts」。
3. README CoinGecko 节：缓存句补明「in memory … every 180 seconds by default, see REFRESH_MS」，使仓库侧口径与代码逐字可对。

**记录在案、已交表单侧无法在本轮改（仅记录）**：
- 表单「60-second in-memory cache」时长错误（实际 180s）——本轮最重发现；评委若照表单对代码会发现对不上。缓解事实：README（评委主要读物）口径已准确且本轮已点名 180s。（注：第 6 轮记录截止前仍可 Edit Submission，是否修订由主线定夺，本轮按任务书只记录不擅改。）
- 表单「no wallet」措辞略夸（实际 throwaway 未注资钱包，README 口径准确）。
- 表单「xStocks/bStocks categories」复数措辞易误读为两个类目（实际一个）。

**复检状态：共 7 轮 / 第二遍换角度以源码常量+全仓 grep+oEmbed/ffprobe
实测对读表单与 README（不采信任一侧自证）/ 最后一轮改了源码陈旧注释、
README 无出处数字与缓存时长点名，表单侧三处措辞问题记录在案**

## 第 8 轮（2026-12-09 06:1x CST，文案角度：已交表单 vs 代码/README 逐句对读）

方法：已交表单逐字全文未在本地存档（缺口如实记），以第 7 轮对表单的
逐项核对记录为「已交表述」基线，逐条回源码常量与 README 复核，并把
修订版全文落盘为 FORM-EDIT-PLAN.md（本地未入 git，供浏览器任务照改）。

- D1（实质错误）：字段 4「60-second in-memory cache」与代码不符——
  本轮复核 `server.mjs:23` `REFRESH_MS ?? 180_000`、`.env.example`
  `REFRESH_MS=180000` 两处一致，修订版改「every 180 seconds by
  default」。
- D2（措辞略夸）：字段 5「no wallet」——代码确有 throwaway 未注资钱包
  对象（只读 DriftClient），修订版改「throwaway, unfunded wallet …
  no transaction is ever signed or sent」（无签名属实，第 7 轮 grep 在案）。
- D3（易误读）：字段 4「xStocks/bStocks categories」——实际只有一个
  CoinGecko 类目 `tokenized-stock`（sample sources 字符串与 radar.mjs
  调用复核一致），修订版改「the tokenized-stock category (equity
  wrappers such as xStocks and bStocks)」。
- 其余字段复核无误：pitch 实质与 README 一致（D4 仅可选统一标点）；
  字段 1/2/6 无误不动；字段 7 已交内容无存档，修订版只备「原值为空/
  泛泛时」才替换，其反馈点（类目覆盖文档、symbol 撞名消歧）均有
  README/代码依据（撞名口径见 README Notes），非编造功能宣称。
- 视频脚本一处预检：seg5「200+ ecosystem tokens」与 sample 实测
  solanaLongTail=202 一致，不算夸大（第 10 轮三处一致性时再并核）。

**本轮产物**：FORM-EDIT-PLAN.md（差异清单 D1–D4 + 字段 3/4/5/7 修订版
全文）。表单在线保存不在本轮权限内，需主线另派浏览器任务执行。

**复检状态：共 8 轮 / 本轮换角度以已交表单核对记录对读源码常量
（server.mjs/.env.example/radar.mjs 三处交叉）/ 本轮改了表单修订版
文案三处实质问题，仓库侧无改动**

## 第 9 轮（2026-12-09 06:1x CST，仓库角度：README 打磨 + 推送回读）

- 新增演示入口：README 顶部 pitch 下加「▶ Demo video (2:52):
  https://youtu.be/xI8z10TA1-8」+ sample 数据集链接（此前 README 通篇
  无视频链接，评委只能从表单进视频）。
- 赛道名对齐官方 listing：「Trading track」→「Trading & Financial
  Markets track」。
- 仓库布局节补 RECHECK.md 一行（自检日志对评委可见）。
- 结构/快速开始复核：Quick start 四步与 package.json scripts
  （start/snapshot）、engines（node ≥18）、.env.example 五项配置逐项
  对上，无改动。
- 推送：commit bcbd7d9（README + 本 RECHECK 第 8 轮）经出口代理 push
  成功（ae932c4..bcbd7d9）；回读远端 raw README 实测新演示行已在线。

**复检状态：共 9 轮 / 本轮换角度以评委找演示的路径打磨仓库门面并
回读远端确认推送落地 / 本轮改了 README 三处**

## 第 10 轮（2026-12-09 06:2x CST，链接/一致性角度）

链接可达性（本轮 curl 长超时实测，全部跟随跳转）：
- GitHub 仓库 https://github.com/ZhangHaozhi001/longtail-radar → 200
- 视频 https://youtu.be/xI8z10TA1-8 → 200（跳转 watch 页）；oEmbed
  标题「Longtail Radar — Funding & Basis Monitor for Solana Long-Tail
  Perps and Tokenized Stocks」、作者 Haozhi Zhang，与成片一致
- Superteam listing 页 → 200
- README 内链：两张 screenshots 与 docs/sample-radar.json 均在仓内
  （git ls-files 在案）；clone 地址与 remote 一致

三处描述一致性（README / 表单修订版 / 视频脚本逐项对）：
- pitch、basis 与 funding APR 公式、tokenized-stock 单类目口径、
  throwaway 钱包只读口径：三处一致（表单以 FORM-EDIT-PLAN 修订版为准）。
- 视频 seg5「200+ ecosystem tokens」与 sample 实测 202 行一致。
- ⚠️ 视频 seg2 字幕「joins every Drift perp market with its CoinGecko
  spot market」略宽：实际 71 个 perp 中 57 个匹配成行、14 个 unmatched
  只计入 counts（README 口径准确）。视频按任务约束不改片、字幕不重烧，
  记为剩余短板；README 的 unmatched 披露即为对冲。

**复检状态：共 10 轮 / 本轮换角度以无登录态直开全部 URL + 三方文案
对读 / 本轮无仓库改动，记一处视频字幕口径短板**

## 第 11 轮（2026-12-09 06:2x CST，评委视角通读）

以评委身份从头通读 README、FORM-EDIT-PLAN、VIDEO-SCRIPT、面板标题：
- 抓到第 9 轮自己新加的软夸大：README 演示行原写「runs locally in
  one minute」——本地构建受 RPC/CoinGecko 拉取耗时影响（本沙箱实测
  远超一分钟），无依据，已改为「runs locally via the Quick start
  below」中性表述。
- 其余通读结论：「dashboards stop at the top-20」为通用叙事框架、
  非产品事实宣称，保留；「issued largely on Solana」有 largely 对冲、
  与视频脚本同口径，保留；2:52 时长标注与 ffprobe 172s 一致。
- FORM-EDIT-PLAN 字段 7 反馈两点均有依据（类目覆盖文档为改进建议、
  symbol 撞名消歧对应 README Notes 实有口径），无编造。

**复检状态：共 11 轮 / 本轮换角度以评委身份通读全部材料并专查本轮
新写文案 / 改了 1 处（自加的「one minute」软夸大）**

## 第 12 轮（2026-12-09 06:2x CST，终轮确认：全量残留扫描）

- 全仓 grep 残留错误口径（60-second / ~86 / in one minute）：README、
  源码、面板零命中；唯一命中是 FORM-EDIT-PLAN 差异清单里对 D1 原
  错误的引用（文档性质，非现行文案）。
- README 中 180s 口径出现 2 处（配置表 + CoinGecko 节），一致。
- 本轮无新改动——迭代终止条件达成（整轮无改动）。

**剩余短板（如实）**：
1. 表单在线 Edit 未执行：D1–D3 三处修订只落盘 FORM-EDIT-PLAN.md，
   须主线另派浏览器任务在 2026-12-16 07:59 CST 前照单替换并保存。
2. 已交表单逐字全文本地无存档：浏览器任务执行时须先回读表单现值
   与差异清单比对，现值与清单不符以现值为准。
3. 视频 seg2 字幕口径略宽（见第 10 轮），按约束不改片，靠 README
   unmatched 披露对冲。
4. 无在线 demo 部署（表单不要求，维持第 1 轮结论）。

**复检状态：共 12 轮 / 第二遍换角度做了全仓残留口径 grep 与三方
一致性对读 / 最后一轮无可改（表单在线保存与视频字幕两项短板如上，
均非本地可闭环）**

## 第 13 轮（2026-12-12 03:27 CST，评委视角最后一轮：可运行性 + 证据门面）

注：任务书称 RECHECK 已有 16 轮，本地实测为 12 轮（grep 计数），本轮起续记 13 轮，不冒充。

- 实质 bug：README 称免费 Demo key 可用，但 `src/coingecko.mjs` 恒发
  `x-cg-pro-api-key` 头，Demo key 按此头会被拒——评委照 Quick start 用
  Demo key 会直接跑不通。已改按 host 选头（pro-api→pro 头、其余→
  `x-cg-demo-api-key`），`src/radar.mjs` 的 sources 标注同步按实际 host
  写 Pro/Demo，不再恒称 Pro API。
- 页脚赛道名残留「Trading track」，与官方「Trading & Financial Markets
  track」及 README 不一致，已改；页脚「CoinGecko Pro API」同步中性化。
- README 新增评委快速路径 + 证据表（71/57/14/100/202，与
  docs/sample-radar.json 的 sources.counts 逐项对上，generatedAt 点名）。
- 新增 LICENSE（此前只在 README 声称 MIT、无文件）、离线单测
  test/radar.test.mjs + `npm test`（符号归一化、auth 头选择、无 key 报错）。
- 安全小修：public/app.js 对 API 派生字符串（symbol/name/image）做 HTML
  转义后再 innerHTML；server.mjs 静态路径校验加分隔符边界，堵同前缀
  兄弟目录穿越。

**复检状态：共 13 轮 / 本轮换角度以评委照 Quick start 实际运行的路径
查可运行性 / 改了 Demo key 头、页脚赛道名、证据表、LICENSE、单测与
两处安全小修**

## 第 14 轮（2026-12-12 03:3x CST，第二遍：diff 全量复核 + 测试 + 残留扫描）

- `npm test` 4/4 通过（离线，无网络无 key）；node --check 四文件语法 OK。
- 全量 git diff 逐行复核：改动只触 README/package.json/public/server/src
  与新增 LICENSE/test，未触 .env、未把 FORM-EDIT-PLAN/demo-video/
  video-assets 纳入提交。
- 残留扫描：README/src/public/server 中「Trading track / 60-second /
  in one minute」零命中；x-cg 头口径三处（代码/README/证据说明）一致。
- 更优方案对比：在线 demo 部署（需托管+key 暴露风险，表单不要求，
  维持不做）vs 证据表+离线单测+Demo key 可跑（零成本、评委可自验，
  本轮采用后者）。重拍视频修正 seg2 字幕口径需用户本人/重剪，成本高
  且 README unmatched 披露已对冲，维持不改、如实列短板。

**剩余短板（如实）**：
1. Superteam 表单在线 Edit 未执行（D1–D3 修订文案在 FORM-EDIT-PLAN.md，
   需登录态浏览器任务在 2026-12-16 07:59 CST 前替换保存）。
2. 视频 seg2 字幕「every Drift perp market」口径略宽（57/71 成行），
   不改片，靠 README/证据表披露对冲。
3. 无在线 demo（表单不要求）。

**复检状态：共 14 轮 / 第二遍换角度做全量 diff 复核、离线测试与残留
口径扫描，并对比在线部署 vs 零成本自验两方案 / 本轮无新改动，短板
如上三项均非本地可闭环**


## 第 15 轮（2026-12-14 00:0x CST，Codex verdict 修复：1 P1 + 2 P2）

来源：longtail-radar-codex PR #1 Codex review（commit f466d95）+ 补充复检评论 7674995315。上一执行者已留未提交部分修复（funding 公式/刷新状态/测试），本轮先核 diff 避免重复，再补齐剩余项。

逐条修复：
- P1 funding 公式：Drift `lastFundingRate` 是金额型（quote currency/contract unit/小时，1e9 缩放）非比例。新增 `computeFundingPct`：funding/hr % = (raw/1e9) / (lastFundingOracleTwap/1e6) x 100（同时间参考价、per contract unit，1M/1K 单位尺度抵消），APR = 时率 x 24 x 365。参考价缺失/非正、打印过期（>2 个 funding period）或未来时间戳时输出 null、不参与排序（radar 与前端排序均置末，hottest 卡跳过 null）。回归测试三组：金额与参考价同比翻倍比例不变、金额为零结果为零、参考价缺失/过期无 APR；另 BTC 手算样本 raw -557,335,166 / 参考 $68,118.628437 = -0.000818%/hr、-7.17% APR（旧公式 -488,226% APR）。README/页脚/FORM-EDIT 字段5 同步纠正；历史捕获（sample/screenshots/视频）funding 列明示为修正前口径、已 superseded，样本文件不改。
- P2 oracle 新鲜度宣称：过滤条件实为 positive historical oracle value，未验新鲜度（slot=0 硬编码）。README、src/drift.mjs 注释、表单字段5 全部改口径，明说未验新鲜度、stale 市场 basis 可误导；funding 侧单独拒过期打印。
- P2 刷新失败状态：`POST /api/refresh` 失败返回 HTTP 502 + ok:false；`GET /api/radar` 附 refresh 块（status/snapshotGeneratedAt/lastAttemptAt/lastSuccessAt/error）；前端失败时显示 stale snapshot 时间+失败原因，成功显示 live build 时间。历史样本与实时数据在 README 分开展示。

验证：npm test 8/8 通过；node --check 五文件 OK；本地起服务（上游指向不可达地址）实测 POST /api/refresh -> 502 {ok:false, refresh.status:failed}、GET /api/radar -> 503 附 refresh 块。查库查重：本轮为已提交作品的代码纠错，非新提交；表单 Edit 前仍须回读现值防覆盖。

剩余短板（如实）：
1. Superteam 表单 Edit 未执行（无 live browser）：FORM-EDIT-READY-1213.md 字段4/5 新版全文已备，须登录态浏览器在官方截止 2026-12-16 07:59 CST 前替换保存并回读（内部死线口径不一：任务书称 12-14 07:59、补充复检称 12-16 07:59，以官方 listing 为准、越早越好）。
2. demo 视频画面/口播 funding 数字仍为修正前捕获，未重拍；README 已披露 superseded。
3. 有旧缓存时刷新失败的 stale 展示路径为代码审查确认，未做成功后失败的端到端实测（上游不可注入）。
4. oracle 新鲜度未做真实校验，只改宣称口径。

**复检状态：共 15 轮 / 本轮换角度按 Codex P1/P2 逐条对源码+手算样本+失败路径实测 / 改了 funding 公式与回归、oracle 宣称、刷新失败状态、README/页脚/表单稿同步；短板如上**

## 第 16 轮（2026-12-14 05:2x CST，Codex c040fba 时间边界同步公开仓）
- Codex 复核指出 ageSec<-300 容忍未来 1-300 秒 funding 打印，与
  「未来时间戳不输出」宣称不符。改 ageSec<0 一律拒绝；回归补
  +1/+300/+301 秒边界（连同 +3600 全 null）。
- npm test 8/8 通过。公开仓 master 同步本轮提交。
- 短板：Superteam 表单 Edit 仍须手机浏览器登录态执行字段4/5
  替换并回读（稿 FORM-EDIT-READY-1213.md，内部死线 12-14 07:59、
  官方截止 12-16 07:59 CST）；视频旧 funding 数字 superseded 已披露。
**复检状态：共 16 轮 / 本轮换角度查未来时间戳边界与公开仓同步 / 改了 ageSec 判定与边界测试，表单 Edit 待浏览器**

## 第 17 轮（2026-12-14 05:29 CST，表单保存回执补 PR 请 Codex 最终核验）
- Superteam 登录态 Edit 已保存，页面回执 "Submission updated successfully"；
  保存后重开 Edit 回读，字段4/5 与 FORM-EDIT-READY-1213.md 已审稿逐字一致。
  五处落盘：180 seconds / tokenized-stock category / throwaway, unfunded /
  funding/hr % = that amount divided by its same-time funding oracle TWAP /
  positive historical oracle value；旧句 funding APR = hourly funding 与
  live oracle print 零残留。无新增 live-app 字段，其余字段与领奖钱包未改。
- 回读观察：Team members' X handles 现值为 @JiangWenx3885（与修改稿比对项
  @0xMogul 不同，本轮按"其余字段不动"保留原值，未擅自改；如需更正另行确认）。
- 保存回执已补 longtail-radar-codex PR #1 评论 7680742939 并 @codex review
  请最终核验（HTTP 201，回读 id/url 一致）；PR 不合并。等 Codex verdict。
- 短板：视频旧 funding 数字 superseded 已披露未重拍；无在线 demo（表单不要求）。
**复检状态：共 17 轮 / 本轮换角度核保存回执五处落盘与旧句零残留、回执补 PR 触发复核 / 表单 Edit 已闭环，等 Codex 最终 verdict**
