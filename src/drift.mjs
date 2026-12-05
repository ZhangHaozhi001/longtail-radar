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
//   - last funding rate (per funding period, ~1h) and its annualised %
//   - long/short base-asset amounts -> open interest estimate
//
// Prediction markets ("...-BET", "...-WIN-...") and markets with no live
// oracle print are filtered out.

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
  const name = rawName.replace(/-PERP$/, '').trim();
  const m = name.match(/^1([MK])(.+)$/);
  if (m) return { base: m[2], unitScale: m[1] === 'M' ? 1e6 : 1e3 };
  return { base: name, unitScale: 1 };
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

      const fundingPerHour =
        pm.amm.lastFundingRate.toNumber() / FUNDING_RATE_PRECISION.toNumber();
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
        fundingRatePerHourPct: fundingPerHour * 100,
        fundingAprPct: fundingPerHour * 24 * 365 * 100,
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
