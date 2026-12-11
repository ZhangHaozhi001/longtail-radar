// Offline unit tests: no network, no API key, no RPC.
// Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseDriftSymbol } from '../src/drift.mjs';
import { CoinGeckoClient } from '../src/coingecko.mjs';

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
