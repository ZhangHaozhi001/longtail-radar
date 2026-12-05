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
