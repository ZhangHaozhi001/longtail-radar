# LongTail Radar

**CoinGecko long-tail spot data — including tokenized stocks — side-by-side with Drift perp funding & basis, read live from Solana mainnet.**

Built for the **Solana Long Tail Hackathon** (CoinGecko API × Superteam Earn), **Trading & Financial Markets track**, December 2026.

**▶ Demo video (2:52): https://youtu.be/xI8z10TA1-8** — a full walkthrough of the running dashboard. A captured dataset is in [`docs/sample-radar.json`](docs/sample-radar.json), and the dashboard itself runs locally via the Quick start below.

![Perp radar](screenshots/01-perp-radar.png)

**Reviewing this entry?** The 2:52 video above shows the running dashboard;
[`docs/sample-radar.json`](docs/sample-radar.json) is a real captured dataset
you can inspect without any API key; and `npm test` runs the offline unit
tests (symbol normalisation + CoinGecko auth-header selection). To run it
live, see Quick start — a free CoinGecko Demo key works (set
`COINGECKO_BASE_URL=https://api.coingecko.com`; the client sends the matching
`x-cg-demo-api-key` header automatically).

Captured-dataset evidence (from `docs/sample-radar.json`, generated
2026-12-01T21:10:50Z; counts are also in the file's `sources.counts`):

| Panel | Rows in capture |
| --- | --- |
| Drift perp markets read on-chain | 71 |
| Perp radar rows (perp joined with CoinGecko spot) | 57 |
| Perp markets with no spot match (named in `unmatchedPerps`, not hidden) | 14 |
| Tokenized stocks | 100 |
| Solana long-tail tokens (beyond top-25 majors) | 202 |

## What it does

Most market dashboards stop at the top-20 coins. The long tail — the hundreds of smaller tokens where funding dislocations and spot/perp basis gaps actually appear — is scattered across a spot aggregator and a perp venue, and nobody shows them on one screen. LongTail Radar does:

- **Perp radar** — every Drift Protocol perp market whose base asset also trades spot on CoinGecko, joined on one row: CoinGecko spot price, Drift mark price, **basis %**, **funding rate (hourly and annualised)**, open interest, 24h spot change and market cap. Sorted by |funding APR| so the most extreme funding prints surface first.
- **Tokenized stocks** — the CoinGecko `tokenized-stock` category (NVDA/TSLA/SPY wrappers such as xStocks and bStocks, issued largely on Solana): price, 24h change, market cap, volume.
- **Solana long tail** — the CoinGecko `solana-ecosystem` category beyond the top-25 majors, each row flagged with whether a Drift perp exists for it.

![Tokenized stocks and Solana long tail](screenshots/02-stocks-and-tail.png)

## Quick start

Requirements: Node.js ≥ 18, a CoinGecko API key (Analyst/Pro plan for the `pro-api` host; a free Demo key works with the public host), and any Solana mainnet RPC endpoint.

```bash
git clone https://github.com/ZhangHaozhi001/longtail-radar.git
cd longtail-radar
npm install
cp .env.example .env   # then fill in COINGECKO_API_KEY
npm start              # dashboard on http://localhost:4173
```

Configuration (`.env`, see `.env.example`):

| Variable | Meaning |
| --- | --- |
| `COINGECKO_API_KEY` | CoinGecko API key. Server-side only — never sent to the browser, never committed. |
| `COINGECKO_BASE_URL` | `https://pro-api.coingecko.com` for Pro/Analyst keys; `https://api.coingecko.com` for Demo keys. |
| `SOLANA_RPC_URL` | Solana mainnet RPC used for read-only Drift account reads. The public endpoint works but is rate-limited; a private endpoint is smoother. |
| `PORT` | HTTP port (default 4173). |
| `REFRESH_MS` | Background refresh interval for the radar dataset (default 180000). |

Verify the data pipeline without the server (writes `docs/sample-radar.json` and prints a summary):

```bash
npm run snapshot
```

API: `GET /api/radar` returns the full joined dataset as JSON; `POST /api/refresh` forces a rebuild.

## How the CoinGecko API is used

CoinGecko is the **core spot data source** of this project. All calls are made server-side by `src/coingecko.mjs` against the CoinGecko API (Pro host with the `x-cg-pro-api-key` header by default; a free Demo key on the public host uses `x-cg-demo-api-key` — the client picks the header by host), using the `/coins/markets` endpoint:

| Call | Purpose |
| --- | --- |
| `/coins/markets?category=tokenized-stock` | The tokenized-stocks panel: spot price, market cap, 24h volume/change for equity wrappers. |
| `/coins/markets?category=solana-ecosystem` | The Solana long-tail panel (top-25 majors filtered out) and the preferred spot reference for Solana-native perp bases. |
| `/coins/markets` (global, pages 1–2, by market cap) | Spot reference for perp bases that are not in the Solana category (e.g. BTC, ETH, TON). |

The join key is the asset symbol; Solana-ecosystem rows take precedence over global rows for the same symbol. No CoinGecko data is scraped or redistributed beyond this dashboard's own display, and responses are cached server-side in memory (one build per refresh interval — every 180 seconds by default, see `REFRESH_MS` — not per visitor).

## How Solana is used

Solana is where the perp side of the radar lives. `src/drift.mjs` reads **Drift Protocol perp market accounts directly from Solana mainnet** through a standard Solana RPC connection (`@solana/web3.js`) and the official `@drift-labs/sdk`:

- A `DriftClient` is opened with a throwaway, unfunded wallet and a bulk account loader with a one-hour cadence — effectively a one-shot, **read-only** snapshot of all perp market accounts. No transaction is ever signed or sent.
- From each on-chain `PerpMarketAccount` we extract the oracle price (`amm.historicalOracleData.lastOraclePrice`), the AMM mark price (mid of the SDK bid/ask quote), the last funding rate (`amm.lastFundingRate`), and long/short base-asset amounts for an open-interest estimate.
- Derived values: **basis %** = (Drift mark − CoinGecko spot) / spot. **Funding** needs care: Drift's `amm.lastFundingRate` is an *amount* (quote currency per contract unit per hour, scaled by `FUNDING_RATE_PRECISION` = 1e9), not a fraction, so **funding / hr %** = (`lastFundingRate` / 1e9) / reference price per contract unit × 100, where the reference price is the same-time funding oracle TWAP (`amm.lastFundingOracleTwap` / `PRICE_PRECISION`, per contract unit, so the 1M/1K unit scale cancels); **funding APR %** = funding / hr % × 24 × 365. Hand-checkable example: BTC-PERP raw `lastFundingRate` −557,335,166 = −$0.557335166 per BTC per hour; against a $68,118.628437 reference that is −0.000818% / hr and −7.17% APR. If the same-time reference price is missing/non-positive or the funding print is stale (older than two funding periods), the row shows no funding value and is excluded from the funding sort rather than shown as 0%.
- Prediction markets (`-BET`, `-WIN`) and markets without a positive historical oracle value are filtered out — that is not a freshness check: oracle validity/freshness is not verified, so a stale market's basis can mislead (the funding conversion separately refuses stale funding prints); `1M`-prefixed markets (e.g. `1MBONK-PERP`) are normalised to per-token prices before joining.

## Project scope & provenance (hackathon compliance)

LongTail Radar is a **new, standalone project created on 2 December 2026**, inside the Long Tail hackathon build window (1–15 December 2026). It is a separate repository with its own codebase, written for this hackathon.

For transparency: the author previously built **PerpDesk**, a Drift *devnet* trading terminal entered in a different competition (the Solana Perps hackathon). LongTail Radar is **not** a modification of PerpDesk and does not share its repository or its code. What carries over is only general know-how — familiarity with the Drift SDK's account layout, which informed how the new mainnet read-only module (`src/drift.mjs`) was written from scratch. Everything in this repository — the CoinGecko integration, the spot×perp join, the radar UI, and the mainnet data path — is new work built for the Long Tail hackathon.

## Repository layout

```
server.mjs          HTTP server: static dashboard + /api/radar (cached, background refresh)
snapshot.mjs        one-shot dataset build -> docs/sample-radar.json
src/coingecko.mjs   CoinGecko API client (server-side key handling, Pro/Demo header by host)
src/drift.mjs       Drift mainnet perp reader (Solana RPC, read-only)
src/radar.mjs       join logic: perp radar + tokenized stocks + Solana long tail
src/env.mjs         tiny .env loader
public/             dashboard (index.html, app.js, style.css) — no build step
docs/sample-radar.json   a real captured dataset (see file's generatedAt)
screenshots/        dashboard screenshots
RECHECK.md          the project's multi-round self-review log (claims vs. code, incl. the data-provenance finding in Notes below)
test/               offline unit tests (`npm test`, no network or key needed)
LICENSE             MIT
```

## Notes & limitations

- **Data provenance of the captures in this repo.** The radar hardcodes nothing: every number is computed at build time from the CoinGecko API response and from the Drift account data that the configured Solana RPC endpoint returns. One caveat reviewers should know: all captures in this repository (the screenshots above, `docs/sample-radar.json`, the demo video) were produced inside a sandbox whose Solana RPC endpoints served a **stale snapshot of the Drift program's accounts** — for example, BTC-PERP's `lastOraclePrice` and `lastFundingRate` were identical to the raw on-chain unit on 1 December and again on 5 December, while CoinGecko spot prices moved normally in between. That is why the Drift-side prints (mark, funding, and therefore basis) look extreme next to spot in these captures. The read path is the standard one — against a production mainnet RPC the same code returns current account state — and the sample dataset is kept unedited because it is a faithful capture of what the endpoint returned.
- **Historical captures vs. live builds are separate.** `docs/sample-radar.json`, the screenshots and the demo video are historical captures (see `generatedAt` in the sample); the dashboard itself only ever shows a live build, labelled with its build time. One correction reviewers should know: captures made before 13 December 2026 converted Drift's amount-type `lastFundingRate` as if it were already a fraction, so the funding / hr and funding APR columns in those captures are overstated by roughly the reference price (e.g. BTC showed −488,226% APR where the corrected conversion gives about −7.17% APR on the same raw print). The sample file is kept unedited as a faithful capture, but its funding columns are superseded by the corrected formula above and covered by offline regression tests (`npm test`); counts, prices and basis in the capture are unaffected. The demo video's on-screen funding values are from the same pre-fix capture.
- Funding APR annualises the *last* hourly funding print; it is a snapshot signal, not a prediction.
- If a background refresh fails, the dashboard keeps serving the previous snapshot but labels it as a stale snapshot with its original build time and the failure reason (`GET /api/radar` exposes the same state in its `refresh` block; `POST /api/refresh` returns `ok: false` with HTTP 502), instead of presenting old data as live.
- The public Solana RPC endpoint rate-limits bulk account loads; if refreshes fail with 429s, point `SOLANA_RPC_URL` at a private endpoint.
- CoinGecko symbol collisions exist (same ticker, different assets); the Solana-ecosystem row is preferred for Solana symbols, but a wrong join is possible for exotic tickers. The unmatched-perp count is reported in the dataset (`sources.counts`) rather than hidden.

## License

MIT (see [`LICENSE`](LICENSE)). Market data belongs to its providers (CoinGecko, Drift Protocol). Nothing here is financial advice.
