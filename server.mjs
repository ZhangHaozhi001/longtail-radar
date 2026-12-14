// LongTail Radar server.
//
// - Serves the static dashboard from public/
// - GET /api/radar returns the joined CoinGecko x Drift dataset as JSON.
//   The dataset is built in the background on boot and refreshed every
//   REFRESH_MS; the CoinGecko API key never leaves this process.
//
// Run:  cp .env.example .env  (fill in COINGECKO_API_KEY)  &&  npm install  &&  npm start

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnv, requireEnv } from './src/env.mjs';
import { buildRadar } from './src/radar.mjs';
import { parsePort, parseRefreshMs } from './src/config.mjs';

loadEnv();

const root = dirname(fileURLToPath(import.meta.url));
const publicDir = join(root, 'public');
const PORT = parsePort(process.env.PORT);
const REFRESH_MS = parseRefreshMs(process.env.REFRESH_MS);

const config = {
  coingeckoKey: requireEnv('COINGECKO_API_KEY'),
  coingeckoBaseUrl: process.env.COINGECKO_BASE_URL ?? 'https://pro-api.coingecko.com',
  solanaRpcUrl: process.env.SOLANA_RPC_URL ?? 'https://api.mainnet-beta.solana.com',
};

let cache = null;
let cacheError = null;
let refreshing = null;
let lastAttemptAt = null;
let lastSuccessAt = null;

function refreshMeta() {
  return {
    status: cacheError ? 'failed' : cache ? 'ok' : 'warming',
    // When refresh fails the dashboard keeps serving the previous
    // snapshot; its generatedAt plus this block make that visible
    // instead of presenting old data as live.
    snapshotGeneratedAt: cache?.generatedAt ?? null,
    lastAttemptAt,
    lastSuccessAt,
    error: cacheError,
  };
}

async function refresh() {
  if (refreshing) return refreshing;
  refreshing = (async () => {
    lastAttemptAt = new Date().toISOString();
    try {
      cache = await buildRadar(config);
      cacheError = null;
      lastSuccessAt = cache.generatedAt;
      console.log(
        `[radar] refreshed ${cache.generatedAt} — perp rows: ${cache.sources.counts.perpRadarRows}, stocks: ${cache.sources.counts.tokenizedStocks}, long tail: ${cache.sources.counts.solanaLongTail}`
      );
    } catch (err) {
      cacheError = String(err?.message ?? err);
      console.error('[radar] refresh failed:', cacheError);
      // Retry soon instead of waiting a full interval — transient upstream
      // slowness (rate limits, proxy hiccups) usually clears in seconds.
      setTimeout(refresh, 30_000).unref();
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

const server = createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (url.pathname === '/api/radar') {
    if (!cache && !refreshing) refresh();
    if (!cache && url.searchParams.get('wait') === '1') await refreshing;
    res.writeHead(cache ? 200 : 503, { 'content-type': MIME['.json'], 'cache-control': 'no-store' });
    res.end(
      JSON.stringify(
        cache
          ? { ...cache, refresh: refreshMeta() }
          : {
              error: cacheError ?? 'radar is warming up, retry in a few seconds',
              refresh: refreshMeta(),
            },
        null,
        2
      )
    );
    return;
  }

  if (url.pathname === '/api/refresh' && req.method === 'POST') {
    // Unauthenticated manual refresh must not let anyone burn upstream
    // API quota in a loop: one manual attempt per 30s when we already
    // have a snapshot to serve.
    if (cache && lastAttemptAt && Date.now() - Date.parse(lastAttemptAt) < 30_000) {
      res.writeHead(429, { 'content-type': MIME['.json'], 'retry-after': '30' });
      res.end(JSON.stringify({ ok: false, error: 'refresh cooldown', refresh: refreshMeta() }));
      return;
    }
    await refresh();
    const ok = !cacheError;
    res.writeHead(ok ? 200 : 502, { 'content-type': MIME['.json'] });
    res.end(
      JSON.stringify({ ok, generatedAt: cache?.generatedAt ?? null, refresh: refreshMeta() })
    );
    return;
  }

  const rel = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
  const filePath = normalize(join(publicDir, rel));
  if (filePath !== publicDir && !filePath.startsWith(publicDir + sep)) {
    res.writeHead(403).end('forbidden');
    return;
  }
  try {
    const body = await readFile(filePath);
    res.writeHead(200, { 'content-type': MIME[extname(filePath)] ?? 'application/octet-stream', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer' });
    res.end(body);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain' });
    res.end('not found');
  }
});

server.listen(PORT, () => {
  console.log(`LongTail Radar listening on http://localhost:${PORT}`);
  refresh();
  setInterval(refresh, REFRESH_MS).unref();
});
