# Long Tail 表单 Edit 修改稿（2026-12-13 备，内部死线 2026-12-14 07:59 CST）

- Listing: https://superteam.fun/earn/listing/long-tail-trading-and-financial-markets-with-coingecko-data/
- 官方截止 2026-12-16 07:59 CST；结果 2026-12-22 公布
- 奖金（USD 口径）：1st $3,000 USDC + Lite plan（值 $5,988 USD）；2nd $2,000 USDC + Lite（$5,988 USD）；3rd $1,250 USDC + Lite（$5,988 USD）；4th/5th Analyst plan（值 $1,548 USD，无现金）
- 已提交：2026-12-05 22:26-22:33 CST，Superteam Earn，弹窗 "Submission Received!"，按钮变 Edit Submission，提交数 104→105（IN-FLIGHT 台账）
- 领奖：平台内置 Earn 钱包（GJSR...6mdk，Privy 托管），非默认地址；Edit 时勿改钱包相关项
- 本稿原则：只修与代码不符/易误读处（D1-D3），不新增未实现功能；未擅自改提交

## 可编辑状态实测（2026-12-13 本轮）
- 公开 listing 页只读回读成功（2026-12-13 05:44 UTC crawl）：赛道、奖金、What to submit、评委标准均在架，未见关闭/结果公布。
- 现有提交逐字全文：本地无存档（FORM-EDIT-PLAN/RECHECK 第7/12/14轮一致确认）；公开页不展示个人提交内容。
- Edit Submission 按钮现况：须登录态（账号 haozhi，12-05 提交时已登录；掉线需 Privy 邮箱码转交或手机自登）。本子代理无 live browser，未能实测登录后按钮/现值——如实标卡点，不猜。
- 注意新口径：listing "What to submit" 现写 "A link to your live app or demo. If there's no UI, link the repo."，但 12-05 实抓表单定义 7 字段无 demo/live 字段。浏览器执行时先回读字段清单：若新增 live-app 字段，本项目无公网部署（表单原不要求），填 GitHub 仓库链接并回报主线确认，勿编造部署链接。

## 优化点清单
| # | 字段 | 问题 | 改法 | 依据 |
|---|---|---|---|---|
| D1 | 4 CoinGecko 作用 | 原「60-second cache」与代码不符 | 180 seconds | server.mjs REFRESH_MS 默认 180_000；README 两处 180s |
| D2 | 5 Solana 使用 | 「no wallet」略夸 | throwaway, unfunded wallet, read-only, never signed/sent | src/drift.mjs new Wallet(Keypair.generate()) |
| D6 必改 | 5 Solana 使用 | funding 公式错误：金额型 lastFundingRate 当比例年化（Codex P1，BTC 样本 -488,226% APR）+ live oracle 宣称过实（P2） | 金额÷同时间 funding oracle TWAP 参考价×100，APR=时率×24×365；参考价缺失/打印过期不输出不排序；过滤口径改 positive historical oracle value、明说未验新鲜度 | src/drift.mjs computeFundingPct + npm test 回归（BTC 手算 -0.000818%/hr、-7.17% APR） |
| D3 | 4 CoinGecko 作用 | 「xStocks/bStocks categories」易误读为两类目 | 单类目 tokenized-stock，xStocks/bStocks 为发行系列 | src/radar.mjs marketsByCategory('tokenized-stock') |
| D4可选 | 3 pitch | 括号版 vs README 破折号版实质一致 | 顺手统一为下方字段3 | README 首行 |
| D5可选 | 7 反馈 | 已交内容无存档，可能为空/泛泛 | 回读后为空/泛泛才用下方字段7；已有具体内容保留 | FORM-EDIT-PLAN |
| 不动 | 1/2/6 | 仓库/视频/@0xMogul 经核无误 | 原样保留，回读比对即可 | 预检+台账 |

其余评委项已闭环（勿在表单夸大）：README 证据表 71/57/14/100/202、Demo key 可跑、LICENSE、npm test、2 张截图、CoinGecko 署名在页脚、provenance/stale RPC 披露。视频 seg2 字幕口径略宽、无在线 demo 为已知短板，表单文案不掩盖。

## 修改稿（逐字段可粘贴；1/2/6 仅供回读比对）
### 字段1 Public GitHub repository（不动）
https://github.com/ZhangHaozhi001/longtail-radar
### 字段2 Demo video（不动，2:52 ≤3min）
https://youtu.be/xI8z10TA1-8
### 字段3 Project name and one-line pitch（D4可选统一）
LongTail Radar — CoinGecko long-tail spot data, including tokenized stocks, side-by-side with Drift perp funding & basis, read live from Solana mainnet.
### 字段4 What role does Coingecko API play in your project?（D1+D3 必改）
CoinGecko is the core spot data source of LongTail Radar. All calls are made server-side (the API key is never sent to the browser) against the /coins/markets endpoint: the tokenized-stock category powers the tokenized-stocks panel (equity wrappers such as xStocks and bStocks); the solana-ecosystem category powers the Solana long-tail panel and is the preferred spot reference for Solana-native perp bases; and the global market list (pages 1–2 by market cap) provides the spot reference for the remaining perp bases (e.g. BTC, ETH). Responses are cached server-side in memory and rebuilt on a refresh interval (every 180 seconds by default), not per visitor. The join key is the asset symbol: each Drift perp market is joined with its CoinGecko spot row on one line, which is what makes the basis % and funding comparison possible.
### 字段5 How does your project use Solana?（D2+D6 必改，整段替换）
Solana is where the perp side of the radar lives. The project reads Drift Protocol perp market accounts directly from Solana mainnet through a standard Solana RPC connection (@solana/web3.js) and the official @drift-labs/sdk. A DriftClient is opened with a throwaway, unfunded wallet purely as a read-only account reader — no transaction is ever signed or sent. From each on-chain PerpMarketAccount it extracts the oracle price, the AMM mark price, the last funding rate and long/short base-asset amounts for an open-interest estimate, then derives basis % = (Drift mark − CoinGecko spot) / spot. Funding needs care: Drift's lastFundingRate is an amount (quote currency per contract unit per hour), not a fraction, so funding/hr % = that amount divided by its same-time funding oracle TWAP price per contract unit × 100, and funding APR % = funding/hr % × 24 × 365; rows whose same-time reference price is missing or whose funding print is stale show no funding value and are excluded from the funding sort. Prediction markets and markets without a positive historical oracle value are filtered out (oracle freshness itself is not verified).
### 字段6 Team members' X handles（不动）
@0xMogul
### 字段7 Any feedback on building with Coingecko API?（选填，仅原值为空/泛泛时）
The category parameter on /coins/markets made this project possible: tokenized-stock and solana-ecosystem are exactly the long-tail universes we needed, and being able to pull them in single calls kept the design simple. Two things would help builders like us: clearer documentation of which plans include category coverage for newer categories, and a symbol-to-id lookup that disambiguates ticker collisions (same ticker, different assets), which we currently resolve by preferring the Solana-ecosystem row.

## 浏览器执行清单（主线派登录态任务，12-14 07:59 CST 前）
1. 登录 Superteam Earn（haozhi）→ listing 页 → Edit Submission；先截图/逐字回读 7 字段现值存档，与本稿比对，现值与「原表述」不符以现值为准并回报。
2. 核字段清单有无新增 live-app/demo 字段（见上新口径）；有则停下回报主线，不编链接。
3. 替换字段4、5 全文（D1-D3+D6 funding 公式，字段5 必须整段替换为下方新版，旧版 funding APR = hourly funding × 24 × 365 一句不得保留）；字段3可选统一；字段7按回读决定；字段1/2/6 不动。
4. 保存 → 重新打开 Edit 回读确认 180 seconds / throwaway, unfunded / tokenized-stock category / funding/hr % = that amount divided by its same-time funding oracle TWAP / positive historical oracle value 五处落盘，且旧句 funding APR = hourly funding 与 live oracle print 零残留，按钮/状态仍为已提交。
5. 回报保存回执原文 + 回读截图；勿改领奖钱包。

## 复检记录
- 第1轮：台账 IN-FLIGHT 行26 + LONGTAIL-FORM-PRECHECK + FORM-EDIT-PLAN + RECHECK 14轮对读，提交记录/链接/字段/奖金一致。
- 第2轮（换角度）：源码实证 D1-D3（server.mjs:23、drift.mjs:48、radar.mjs:23-24）+ git HEAD d248c9b 与 origin/master 一致 + 公开 listing 只读回读现行奖金/What to submit，发现 live-app 口径与原表单定义差异并写入执行清单。
- 短板：登录后现值/Edit 按钮未实测（无 live browser）；已交全文无本地存档；视频字幕/无在线 demo 已知短板未改。
