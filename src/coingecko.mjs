// CoinGecko Pro API client.
//
// Everything in this module runs server-side only: the API key is attached
// here and never leaves the process. The radar uses three CoinGecko datasets:
//
//   1. Tokenized stocks   — /coins/markets?category=tokenized-stock
//      (xStocks / bStocks wrappers of NVDA, TSLA, SPY, ... mostly issued on Solana)
//   2. Solana long tail   — /coins/markets?category=solana-ecosystem
//      (we drop the top majors and keep the long tail of the ecosystem)
//   3. Global long tail   — /coins/markets ordered by market cap, pages 2-3
//      (mid/small caps that are most likely to also trade as Drift perps)
//
// Docs: https://docs.coingecko.com/reference/coins-markets

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export class CoinGeckoClient {
  constructor({ apiKey, baseUrl = 'https://pro-api.coingecko.com' }) {
    if (!apiKey) throw new Error('CoinGeckoClient: apiKey is required');
    this.apiKey = apiKey;
    this.baseUrl = baseUrl.replace(/\/$/, '');
  }

  async #get(path, params = {}) {
    const url = new URL(this.baseUrl + path);
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
    }
    let lastErr;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await fetch(url, {
          headers: { 'x-cg-pro-api-key': this.apiKey, accept: 'application/json' },
          signal: AbortSignal.timeout(90_000),
        });
        if (res.status === 429) {
          await sleep(1500 * (attempt + 1));
          continue;
        }
        if (!res.ok) throw new Error(`CoinGecko ${path} -> HTTP ${res.status}`);
        return await res.json();
      } catch (err) {
        lastErr = err;
        await sleep(800 * (attempt + 1));
      }
    }
    throw lastErr ?? new Error(`CoinGecko ${path} failed`);
  }

  /** Market rows for one category, normalised to the radar shape. */
  async marketsByCategory(category, { perPage = 100, page = 1 } = {}) {
    const rows = await this.#get('/api/v3/coins/markets', {
      vs_currency: 'usd',
      category,
      order: 'market_cap_desc',
      per_page: perPage,
      page,
      price_change_percentage: '24h',
      precision: 'full',
    });
    return rows.map(normaliseMarket);
  }

  /** Global market-cap pages (used to widen the long-tail perp overlap). */
  async marketsByPage(page, { perPage = 250 } = {}) {
    const rows = await this.#get('/api/v3/coins/markets', {
      vs_currency: 'usd',
      order: 'market_cap_desc',
      per_page: perPage,
      page,
      price_change_percentage: '24h',
      precision: 'full',
    });
    return rows.map(normaliseMarket);
  }
}

function normaliseMarket(r) {
  return {
    id: r.id,
    symbol: (r.symbol ?? '').toUpperCase(),
    name: r.name,
    image: r.image ?? null,
    spotPrice: r.current_price ?? null,
    marketCap: r.market_cap ?? null,
    marketCapRank: r.market_cap_rank ?? null,
    volume24h: r.total_volume ?? null,
    change24hPct: r.price_change_percentage_24h ?? null,
    high24h: r.high_24h ?? null,
    low24h: r.low_24h ?? null,
    lastUpdated: r.last_updated ?? null,
  };
}
