// Offline unit tests: no network, no API key, no RPC.
// Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseDriftSymbol, computeFundingPct } from '../src/drift.mjs';
import { CoinGeckoClient } from '../src/coingecko.mjs';
import { parsePort, parseRefreshMs } from '../src/config.mjs';

test('parseDriftSymbol: plain perp', () => {
  assert.deepEqual(parseDriftSymbol('SOL-PERP'), { base: 'SOL', unitScale: 1 });
});

test('parseDriftSymbol: 1M / 1K prefixed markets normalise to per-token', () => {
  assert.deepEqual(parseDriftSymbol('1MBONK-PERP'), { base: 'BONK', unitScale: 1e6 });
  assert.deepEqual(parseDriftSymbol('1KPEPE-PERP'), { base: 'PEPE', unitScale: 1e3 });
});

test('CoinGecko auth header matches the plan host', () => {
  const pro = new CoinGeckoClient({ apiKey: 'k', baseUrl: 'https://pro-api.coingecko.com' });
  assert.equal(pro.apiKeyHeader, 'x-cg-pro-api-key');
  const demo = new CoinGeckoClient({ apiKey: 'k', baseUrl: 'https://api.coingecko.com' });
  assert.equal(demo.apiKeyHeader, 'x-cg-demo-api-key');
});

test('CoinGecko client requires a key', () => {
  assert.throws(() => new CoinGeckoClient({ apiKey: '' }), /apiKey is required/);
});

// Funding conversion regressions. Drift's lastFundingRate is an AMOUNT
// (quote currency per contract unit per hour, scaled by 1e9), not a
// fraction; the hourly % divides it by the same-time reference price
// per contract unit (lastFundingOracleTwap, scaled by 1e6).
const NOW = 1_800_000_000;
const fresh = { lastFundingRateTs: NOW - 600, fundingPeriodSec: 3600, nowSec: NOW };

test('funding: amount and reference price scaling together leaves % unchanged', () => {
  const a = computeFundingPct({
    lastFundingRateRaw: -557_335_166, // -$0.557335166 per unit per hour
    referencePriceRaw: 68_118_628_437, // $68,118.628437 per unit
    ...fresh,
  });
  const b = computeFundingPct({
    lastFundingRateRaw: -557_335_166 * 2,
    referencePriceRaw: 68_118_628_437 * 2,
    ...fresh,
  });
  assert.ok(Math.abs(a.fundingRatePerHourPct - b.fundingRatePerHourPct) < 1e-12);
  assert.ok(Math.abs(a.fundingAprPct - b.fundingAprPct) < 1e-9);
});

test('funding: BTC hand-checkable sample (raw amount / reference price)', () => {
  // -0.557335166 / 68118.628437 * 100 = -0.00081818...% per hour,
  // APR = hourly * 24 * 365 = -7.167...% (not the old -488,225%).
  const r = computeFundingPct({
    lastFundingRateRaw: -557_335_166,
    referencePriceRaw: 68_118_628_437,
    ...fresh,
  });
  assert.ok(Math.abs(r.fundingRatePerHourPct - -0.000818183188341) < 1e-12);
  assert.ok(Math.abs(r.fundingAprPct - r.fundingRatePerHourPct * 24 * 365) < 1e-12);
  assert.ok(Math.abs(r.fundingAprPct - -7.167284) < 1e-5);
});

test('funding: zero amount is exactly zero', () => {
  const r = computeFundingPct({
    lastFundingRateRaw: 0,
    referencePriceRaw: 68_118_628_437,
    ...fresh,
  });
  assert.equal(r.fundingRatePerHourPct, 0);
  assert.equal(r.fundingAprPct, 0);
});

test('funding: missing or stale same-time reference yields no APR', () => {
  const base = { lastFundingRateRaw: -557_335_166, referencePriceRaw: 68_118_628_437 };
  for (const bad of [
    { ...base, referencePriceRaw: 0, ...fresh },
    { ...base, referencePriceRaw: undefined, ...fresh },
    { ...base, referencePriceRaw: -1, ...fresh },
    // stale print: older than two funding periods
    { ...base, lastFundingRateTs: NOW - 7201, fundingPeriodSec: 3600, nowSec: NOW },
    // missing / future timestamp
    { ...base, lastFundingRateTs: 0, fundingPeriodSec: 3600, nowSec: NOW },
    { ...base, lastFundingRateTs: NOW + 1, fundingPeriodSec: 3600, nowSec: NOW },
    { ...base, lastFundingRateTs: NOW + 300, fundingPeriodSec: 3600, nowSec: NOW },
    { ...base, lastFundingRateTs: NOW + 301, fundingPeriodSec: 3600, nowSec: NOW },
    { ...base, lastFundingRateTs: NOW + 3600, fundingPeriodSec: 3600, nowSec: NOW },
  ]) {
    assert.deepEqual(computeFundingPct(bad), {
      fundingRatePerHourPct: null,
      fundingAprPct: null,
    });
  }
});

test('config: malformed PORT/REFRESH_MS fall back, never NaN interval', () => {
  assert.equal(parsePort('abc'), 4173); assert.equal(parsePort('0'), 4173);
  assert.equal(parsePort('8080'), 8080);
  assert.equal(parseRefreshMs('abc'), 180000); assert.equal(parseRefreshMs('1'), 180000);
  assert.equal(parseRefreshMs('60000'), 60000);
});
test('funding: NaN nowSec yields no APR', () => {
  assert.deepEqual(computeFundingPct({lastFundingRateRaw:1,referencePriceRaw:1000000,lastFundingRateTs:NOW-60,nowSec:NaN}),
    {fundingRatePerHourPct:null,fundingAprPct:null});
});
test('parseDriftSymbol: null/empty safe', () => {
  assert.deepEqual(parseDriftSymbol(null), {base:'',unitScale:1});
});
