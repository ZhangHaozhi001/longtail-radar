// One-shot snapshot: builds the radar dataset once, writes it to
// docs/sample-radar.json and prints a human summary. Handy for verifying
// the data pipeline without starting the server:
//
//   npm run snapshot
//
// (Reads COINGECKO_API_KEY etc. from .env — see .env.example.)

import { writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnv, requireEnv } from './src/env.mjs';
import { buildRadar } from './src/radar.mjs';

loadEnv();

const radar = await buildRadar({
  coingeckoKey: requireEnv('COINGECKO_API_KEY'),
  coingeckoBaseUrl: process.env.COINGECKO_BASE_URL ?? 'https://pro-api.coingecko.com',
  solanaRpcUrl: process.env.SOLANA_RPC_URL ?? 'https://api.mainnet-beta.solana.com',
});

const out = join(dirname(fileURLToPath(import.meta.url)), 'docs', 'sample-radar.json');
await writeFile(out, JSON.stringify(radar, null, 2));
console.log(`wrote ${out}`);
console.log(`generatedAt: ${radar.generatedAt}`);
console.log('counts:', radar.sources.counts);
console.log('\nTop funding (annualised):');
for (const r of radar.perpRadar.slice(0, 8)) {
  console.log(
    `  ${r.symbol.padEnd(10)} spot $${fmt(r.spotPrice)}  mark $${fmt(r.markPrice)}  basis ${r.basisPct.toFixed(2)}%  funding APR ${r.fundingAprPct.toFixed(1)}%  OI $${Math.round(r.openInterestUsd).toLocaleString()}`
  );
}
console.log('\nTokenized stocks (first 5):');
for (const s of radar.tokenizedStocks.slice(0, 5)) {
  console.log(`  ${s.symbol.padEnd(8)} ${s.name} — $${fmt(s.spotPrice)} (${s.change24hPct?.toFixed(2)}% 24h)`);
}

function fmt(n) {
  if (n === null || n === undefined) return 'n/a';
  return n >= 1 ? n.toFixed(2) : n.toPrecision(3);
}
