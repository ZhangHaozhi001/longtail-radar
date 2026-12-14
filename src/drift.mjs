// Drift Protocol (Solana mainnet) read-only market reader.
//
// We open a DriftClient with a throwaway wallet and a bulk account loader
// whose polling cadence is set to one hour — effectively a one-shot snapshot
// of every perp market account, read straight from Solana mainnet via RPC.
// No transactions are ever signed or sent; the wallet is never funded.
//
// For each perp market we extract:
//   - oracle price (the market's Pyth/Switchboard oracle print)
//   - mark price (mid of the SDK bid/ask quote for the AMM)
//   - last funding rate: Drift stores it as a quote-currency AMOUNT per
//     contract unit per funding period (~1h), scaled by
//     FUNDING_RATE_PRECISION -- not as a fraction. The hourly % is that
//     amount divided by the reference (funding oracle TWAP) price per
//     contract unit; see computeFundingPct below.
//   - long/short base-asset amounts -> open interest estimate
//
// Prediction markets ("...-BET", "...-WIN-...") and markets with no
// positive historical oracle value are filtered out. Note: a positive
// historical value is not a freshness check -- this reader does not
// verify oracle validity/freshness (slot is passed as 0 to the SDK
// bid/ask helper), so basis for a stale market can be misleading; the
// funding conversion separately refuses stale funding prints.

import { Connection, Keypair, PublicKey } from '@solana/web3.js';
import pkg from '@drift-labs/sdk';

const {
  DriftClient,
  Wallet,
  initialize,
  CustomizedCadenceBulkAccountLoader,
  FUNDING_RATE_PRECISION,
  PRICE_PRECISION,
  BASE_PRECISION,
  BN,
  calculateBidAskPrice,
} = pkg;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** "1MBONK-PERP" -> { base: "BONK", unitScale: 1e6 } ; "SOL-PERP" -> { base: "SOL", unitScale: 1 } */
export function parseDriftSymbol(rawName) {
  const name = String(rawName ?? '').replace(/-PERP$/, '').trim();
  const m = name.match(/^1([MK])(.+)$/);
  if (m) return { base: m[2], unitScale: m[1] === 'M' ? 1e6 : 1e3 };
  return { base: name, unitScale: 1 };
}

/**
 * Convert Drift's amount-type lastFundingRate to an hourly percentage.
 *
 * On-chain semantics (mirrors the SDK's getLastFundingBasis conversion in
 * @drift-labs/sdk math/market.js, which computes
 * lastFundingRate * PRICE_PRECISION / lastFundingOracleTwap * 24 and then
 * treats /FUNDING_RATE_PRECISION as a fraction):
 *   amountPerUnitPerHour = lastFundingRateRaw / FUNDING_RATE_PRECISION
 *   hourlyFraction       = amountPerUnitPerHour / referencePricePerUnit
 * where referencePricePerUnit = lastFundingOracleTwapRaw / PRICE_PRECISION
 * (price per contract unit, e.g. per 1MBONK unit, before per-token
 * normalisation -- the amount is also per contract unit, so the unit
 * scale cancels).
 *
 * Returns nulls (no APR, excluded from funding sort) when the same-time
 * reference price is missing/non-positive or the funding print is stale
 * (older than two funding periods) or timestamped in the future.
 */
export function computeFundingPct({
  lastFundingRateRaw,
  referencePriceRaw,
  lastFundingRateTs,
  fundingPeriodSec = 3600,
  nowSec = Math.floor(Date.now() / 1000),
}) {
  const none = { fundingRatePerHourPct: null, fundingAprPct: null };
  if (!Number.isFinite(lastFundingRateRaw)) return none;
  if (!Number.isFinite(referencePriceRaw) || referencePriceRaw <= 0) return none;
  if (!Number.isFinite(lastFundingRateTs) || lastFundingRateTs <= 0) return none;
  const period =
    Number.isFinite(fundingPeriodSec) && fundingPeriodSec > 0 ? fundingPeriodSec : 3600;
  if (!Number.isFinite(nowSec)) return none; // NaN age passed both comparisons before
  const ageSec = nowSec - lastFundingRateTs;
  if (ageSec < 0 || ageSec > 2 * period) return none;
  const amountPerUnitPerHour = lastFundingRateRaw / FUNDING_RATE_PRECISION.toNumber();
  const referencePricePerUnit = referencePriceRaw / PRICE_PRECISION.toNumber();
  const fundingRatePerHourPct = (amountPerUnitPerHour / referencePricePerUnit) * 100;
  return {
    fundingRatePerHourPct,
    fundingAprPct: fundingRatePerHourPct * 24 * 365,
  };
}

export async function fetchDriftPerps(rpcUrl, { timeoutMs = 180_000 } = {}) {
  const cfg = initialize({ env: 'mainnet-beta' });
  const connection = new Connection(rpcUrl, 'confirmed');
  const loader = new CustomizedCadenceBulkAccountLoader(connection, 'confirmed', 3_600_000);
  const client = new DriftClient({
    connection,
    wallet: new Wallet(Keypair.generate()),
    programID: new PublicKey(cfg.DRIFT_PROGRAM_ID),
    accountSubscription: { type: 'custom', accountLoader: loader },
    env: 'mainnet-beta',
  });
  try {
    await Promise.race([
      client.subscribe(),
      sleep(timeoutMs).then(() => {
        throw new Error(`Drift: subscribe timed out after ${timeoutMs}ms`);
      }),
    ]);
    // Wait until the bulk loader has delivered the market accounts.
    const deadline = Date.now() + timeoutMs;
    while (client.getPerpMarketAccounts().length === 0 && Date.now() < deadline) {
      await sleep(500);
    }
    const accounts = client.getPerpMarketAccounts();
    if (accounts.length === 0) throw new Error('Drift: no perp market accounts loaded');

    const out = [];
    for (const pm of accounts) {
      const rawName = Buffer.from(pm.name).toString('utf8').trim();
      if (!rawName.endsWith('-PERP')) continue;
      if (rawName.includes('-BET') || rawName.includes('-WIN')) continue;

      const oracleRaw = pm.amm.historicalOracleData.lastOraclePrice;
      if (!oracleRaw || oracleRaw.lte(0)) continue;
      const oraclePrice = oracleRaw.toNumber() / PRICE_PRECISION.toNumber();

      let markPrice = oraclePrice;
      try {
        // AMM mark ~= mid of the SDK's bid/ask quote for this market.
        const oracleData = {
          price: oracleRaw,
          slot: new BN(0),
          confidence: pm.amm.historicalOracleData.lastOracleConf ?? new BN(0),
          hasSufficientNumberOfDataPoints: true,
        };
        const [bid, ask] = calculateBidAskPrice(pm.amm, oracleData);
        const mid = bid.add(ask).div(new BN(2));
        if (mid.gt(0)) markPrice = mid.toNumber() / PRICE_PRECISION.toNumber();
      } catch {
        /* fall back to oracle price */
      }

      const funding = computeFundingPct({
        lastFundingRateRaw: pm.amm.lastFundingRate?.toNumber(),
        // Same-time reference price: the oracle TWAP the funding print was
        // computed against (per contract unit), not the spot print.
        referencePriceRaw: pm.amm.lastFundingOracleTwap?.toNumber(),
        lastFundingRateTs: pm.amm.lastFundingRateTs?.toNumber(),
        fundingPeriodSec: pm.amm.fundingPeriod?.toNumber(),
      });
      const longBase =
        Math.abs(pm.amm.baseAssetAmountLong?.toNumber() ?? 0) / BASE_PRECISION.toNumber();
      const shortBase =
        Math.abs(pm.amm.baseAssetAmountShort?.toNumber() ?? 0) / BASE_PRECISION.toNumber();
      const { base, unitScale } = parseDriftSymbol(rawName);

      out.push({
        marketIndex: pm.marketIndex,
        name: rawName,
        baseSymbol: base,
        unitScale,
        // prices normalised to per-token terms so they compare with spot
        oraclePrice: oraclePrice / unitScale,
        markPrice: markPrice / unitScale,
        fundingRatePerHourPct: funding.fundingRatePerHourPct,
        fundingAprPct: funding.fundingAprPct,
        openInterestUsd: ((longBase + shortBase) / 2) * oraclePrice,
        numberOfUsers: pm.numberOfUsers ?? null,
      });
    }
    return out.sort((a, b) => a.marketIndex - b.marketIndex);
  } finally {
    try {
      await client.unsubscribe();
    } catch {
      /* ignore teardown errors */
    }
    try {
      loader.stopPolling();
    } catch {
      /* ignore */
    }
  }
}
