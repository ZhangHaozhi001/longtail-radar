// LongTail Radar dashboard: renders /api/radar into the three panels.

const $ = (sel) => document.querySelector(sel);

const fmtUsd = (n, digits) => {
  if (n === null || n === undefined || !Number.isFinite(n)) return '—';
  if (digits !== undefined) return '$' + n.toFixed(digits);
  if (Math.abs(n) >= 1) return '$' + n.toLocaleString('en-US', { maximumFractionDigits: 2 });
  return '$' + n.toPrecision(3);
};
const fmtBig = (n) => {
  if (n === null || n === undefined || !Number.isFinite(n)) return '—';
  if (n >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
  if (n >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
  if (n >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K';
  return '$' + n.toFixed(0);
};
const fmtPct = (n, digits = 2) => (n === null || n === undefined || !Number.isFinite(n) ? '—' : n.toFixed(digits) + '%');
const cls = (n) => (n === null || n === undefined ? '' : n >= 0 ? 'pos' : 'neg');
const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const img = (url) =>
  // Only https images: esc() alone would let a javascript:/data: URL through.
  typeof url === 'string' && url.startsWith('https://')
    ? `<img src="${esc(url)}" alt="" loading="lazy" onerror="this.remove()">` : '';

let perpRows = [];
let sortKey = 'fundingAprPct';
let sortAbs = true;
let sortDir = -1;

function renderPerps() {
  const rows = [...perpRows].sort((a, b) => {
    // Null funding (no same-time reference price / stale print) sorts
    // last in both directions, never as 0%.
    if (a[sortKey] == null && b[sortKey] == null) return 0;
    if (a[sortKey] == null) return 1;
    if (b[sortKey] == null) return -1;
    const av = sortAbs ? Math.abs(a[sortKey]) : a[sortKey];
    const bv = sortAbs ? Math.abs(b[sortKey]) : b[sortKey];
    if (typeof av === 'string') return sortDir * av.localeCompare(bv);
    return sortDir * (av - bv);
  });
  $('#perp-table tbody').innerHTML = rows
    .map(
      (r) => `<tr>
        <td><span class="asset">${img(r.image)}<span class="sym">${esc(r.symbol)}</span><span class="name">${esc(r.name ?? '')}</span></span></td>
        <td class="num">${fmtUsd(r.spotPrice)}</td>
        <td class="num">${fmtUsd(r.markPrice)}</td>
        <td class="num ${cls(r.basisPct)}">${fmtPct(r.basisPct)}</td>
        <td class="num ${cls(r.fundingRatePerHourPct)}">${fmtPct(r.fundingRatePerHourPct, 4)}</td>
        <td class="num ${Math.abs(r.fundingAprPct) >= 50 ? 'hot' : cls(r.fundingAprPct)}">${fmtPct(r.fundingAprPct, 1)}</td>
        <td class="num">${fmtBig(r.openInterestUsd)}</td>
        <td class="num ${cls(r.spotChange24hPct)}">${fmtPct(r.spotChange24hPct)}</td>
        <td class="num">${fmtBig(r.spotMarketCap)}</td>
      </tr>`
    )
    .join('');
}

function renderStocks(rows) {
  $('#stock-table tbody').innerHTML = rows
    .slice(0, 15)
    .map(
      (s) => `<tr>
        <td><span class="asset">${img(s.image)}<span class="sym">${esc(s.symbol)}</span><span class="name">${esc(s.name)}</span></span></td>
        <td class="num">${fmtUsd(s.spotPrice)}</td>
        <td class="num ${cls(s.change24hPct)}">${fmtPct(s.change24hPct)}</td>
        <td class="num">${fmtBig(s.marketCap)}</td>
        <td class="num">${fmtBig(s.volume24h)}</td>
      </tr>`
    )
    .join('');
}

function renderTail(rows) {
  $('#tail-table tbody').innerHTML = rows
    .slice(0, 20)
    .map(
      (s) => `<tr>
        <td><span class="asset">${img(s.image)}<span class="sym">${esc(s.symbol)}</span><span class="name">#${esc(s.marketCapRank ?? '—')} ${esc(s.name)}</span></span></td>
        <td class="num">${fmtUsd(s.spotPrice)}</td>
        <td class="num ${cls(s.change24hPct)}">${fmtPct(s.change24hPct)}</td>
        <td class="num">${fmtBig(s.marketCap)}</td>
        <td>${s.hasPerp ? '<span class="badge yes">perp</span>' : '<span class="badge">spot only</span>'}</td>
      </tr>`
    )
    .join('');
}

function renderStats(data) {
  const c = data.sources.counts;
  const hottest = data.perpRadar.find((r) => r.fundingAprPct != null);
  const cards = [
    { v: c.perpRadarRows, k: 'perp radar rows' },
    { v: c.driftPerps, k: 'Drift perps read on-chain' },
    { v: c.tokenizedStocks, k: 'tokenized stocks' },
    { v: c.solanaLongTail, k: 'Solana long-tail tokens' },
    {
      v: hottest ? `${esc(hottest.symbol)} ${hottest.fundingAprPct.toFixed(0)}%` : '—',
      k: 'hottest funding APR',
    },
  ];
  $('#stats').innerHTML = cards
    .map((c) => `<div class="stat"><div class="v">${c.v}</div><div class="k">${c.k}</div></div>`)
    .join('');
}

async function load(wait = false) {
  $('#status').textContent = 'loading…';
  try {
    const res = await fetch('/api/radar' + (wait ? '?wait=1' : ''));
    const data = await res.json();
    if (!res.ok || data.error) {
      $('#status').textContent = 'warming up — the first on-chain read takes ~30s, retrying…';
      setTimeout(() => load(true), 4000);
      return;
    }
    perpRows = data.perpRadar;
    renderPerps();
    renderStocks(data.tokenizedStocks);
    renderTail(data.solanaLongTail);
    renderStats(data);
    const snapTime = new Date(data.generatedAt).toLocaleString();
    $('#status').textContent =
      data.refresh?.status === 'failed'
        ? `stale snapshot from ${snapTime} — refresh failed: ${data.refresh.error ?? 'unknown error'}`
        : 'live build updated ' + snapTime;
  } catch (err) {
    $('#status').textContent = 'failed to load: ' + err.message;
  }
}

document.querySelectorAll('#perp-table th').forEach((th) => {
  th.addEventListener('click', () => {
    const key = th.dataset.key;
    if (!key) return;
    if (sortKey === key) {
      sortDir = -sortDir;
    } else {
      sortKey = key;
      sortAbs = key === 'fundingAprPct' || key === 'fundingRatePerHourPct';
      sortDir = -1;
    }
    renderPerps();
  });
});

$('#refresh-btn').addEventListener('click', async () => {
  $('#status').textContent = 'refreshing on-chain data…';
  await fetch('/api/refresh', { method: 'POST' });
  load();
});

load(true);
