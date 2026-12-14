// Radar assembly: join CoinGecko spot data with Drift perp data.
//
// The headline view is the *perp radar*: every Drift perp whose base asset
// also trades spot on CoinGecko, with the perp's mark/oracle price, the
// basis versus CoinGecko spot, and the annualised funding rate. Most Drift
// bases are exactly the "long tail" (WIF, BONK, JUP, POPCAT, ...), which is
// what this hackathon track is about.
//
// Two spot-only panels complete the picture:
//   - tokenized stocks (CoinGecko category, largely Solana-issued wrappers)
//   - the Solana-ecosystem long tail beyond the top majors, each row flagged
//     with whether a Drift perp exists for it.

import { CoinGeckoClient } from './coingecko.mjs';
import { fetchDriftPerps } from './drift.mjs';

const MAJOR_RANK_CUTOFF = 25; // solana-ecosystem rows ranked better than this are "majors"

export async function buildRadar({ coingeckoKey, coingeckoBaseUrl = 'https://pro-api.coingecko.com', solanaRpcUrl }) {
  const cg = new CoinGeckoClient({ apiKey: coingeckoKey, baseUrl: coingeckoBaseUrl });

  const [stocks, solanaEco, globalPage1, globalPage2, driftPerps] = await Promise.all([
    cg.marketsByCategory('tokenized-stock', { perPage: 100 }),
    cg.marketsByCategory('solana-ecosystem', { perPage: 250 }),
    cg.marketsByPage(1, { perPage: 250 }),
    cg.marketsByPage(2, { perPage: 250 }),
    fetchDriftPerps(solanaRpcUrl),
  ]);

  // Spot lookup by symbol. Solana-ecosystem rows win over global rows
  // (same symbol can exist on several chains; the Solana one is our subject).
  const spotBySymbol = new Map();
  for (const row of [...globalPage1, ...globalPage2])
    if (!spotBySymbol.has(row.symbol)) spotBySymbol.set(row.symbol, row);
  for (const row of solanaEco) spotBySymbol.set(row.symbol, row);
  for (const row of stocks) if (!spotBySymbol.has(row.symbol)) spotBySymbol.set(row.symbol, row);

  const perpSymbols = new Set(driftPerps.map((p) => p.baseSymbol));

  const perpRadar = [];
  const unmatchedPerps = [];
  for (const perp of driftPerps) {
    const spot = spotBySymbol.get(perp.baseSymbol);
    if (!spot || !Number.isFinite(spot.spotPrice) || spot.spotPrice <= 0 || !Number.isFinite(perp.markPrice) || perp.markPrice <= 0) {
      unmatchedPerps.push(perp.name);
      continue;
    }
    perpRadar.push({
      symbol: perp.baseSymbol,
      name: spot.name,
      image: spot.image,
      spotPrice: spot.spotPrice,
      markPrice: perp.markPrice,
      oraclePrice: perp.oraclePrice,
      basisPct: ((perp.markPrice - spot.spotPrice) / spot.spotPrice) * 100,
      fundingRatePerHourPct: perp.fundingRatePerHourPct,
      fundingAprPct: perp.fundingAprPct,
      openInterestUsd: perp.openInterestUsd,
      spotChange24hPct: spot.change24hPct,
      spotMarketCap: spot.marketCap,
      spotVolume24h: spot.volume24h,
      marketCapRank: spot.marketCapRank,
    });
  }
  // Most extreme funding first — that is what a radar is for.
  // Rows with no same-time funding reference price (or a stale print)
  // carry a null APR and always sort last, never as if they were 0%.
  perpRadar.sort((a, b) => {
    const av = a.fundingAprPct == null ? null : Math.abs(a.fundingAprPct);
    const bv = b.fundingAprPct == null ? null : Math.abs(b.fundingAprPct);
    if (av === null && bv === null) return 0;
    if (av === null) return 1;
    if (bv === null) return -1;
    return bv - av;
  });

  const solanaLongTail = solanaEco
    .filter((r) => r.marketCapRank == null || r.marketCapRank > MAJOR_RANK_CUTOFF) // unranked = long tail, not a major
    .map((r) => ({ ...r, hasPerp: perpSymbols.has(r.symbol) }));

  return {
    generatedAt: new Date().toISOString(),
    sources: {
      coingecko: `CoinGecko API (${(coingeckoBaseUrl ?? '').includes('pro-api') ? 'Pro' : 'Demo'} host) — /coins/markets (categories: tokenized-stock, solana-ecosystem; global pages 1-2)`,
      drift: 'Drift Protocol perp market accounts, read from Solana mainnet via RPC',
      counts: {
        driftPerps: driftPerps.length,
        perpRadarRows: perpRadar.length,
        tokenizedStocks: stocks.length,
        solanaLongTail: solanaLongTail.length,
        unmatchedPerps: unmatchedPerps.length,
      },
    },
    perpRadar,
    tokenizedStocks: stocks,
    solanaLongTail,
    unmatchedPerps,
  };
}
