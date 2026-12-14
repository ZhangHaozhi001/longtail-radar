// Env numeric parsing with safe fallbacks: a malformed REFRESH_MS
// previously became NaN, and setInterval(NaN) fires ~every 1ms,
// hammering upstream APIs. Invalid values fall back to defaults.
export function parsePort(raw, fallback = 4173) {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 && n < 65536 ? n : fallback;
}
export function parseRefreshMs(raw, fallback = 180_000) {
  const n = Number(raw);
  return Number.isFinite(n) && n >= 10_000 ? n : fallback;
}
