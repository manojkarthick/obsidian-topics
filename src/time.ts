const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
const WEEK_MS = 7 * DAY_MS;
const MONTH_MS = 30 * DAY_MS;
const YEAR_MS = 365 * DAY_MS;

export function formatRelativeAge(mtimeMs: number, nowMs = Date.now()): string {
  const elapsed = Math.max(0, nowMs - mtimeMs);

  if (elapsed < MINUTE_MS) return "just now";
  if (elapsed < HOUR_MS) return `${Math.floor(elapsed / MINUTE_MS)}m ago`;
  if (elapsed < DAY_MS) return `${Math.floor(elapsed / HOUR_MS)}h ago`;
  if (elapsed < WEEK_MS) return `${Math.floor(elapsed / DAY_MS)}d ago`;
  if (elapsed < MONTH_MS) return `${Math.floor(elapsed / WEEK_MS)}w ago`;
  if (elapsed < YEAR_MS) return `${Math.floor(elapsed / MONTH_MS)}mo ago`;
  return `${Math.floor(elapsed / YEAR_MS)}y ago`;
}

/**
 * Returns a normalized 0..1 aging factor on a logarithmic curve over ~60 days.
 * 0 = touched within the last hour (full crispness)
 * ~0.4 = ~3 days untouched
 * ~0.7 = ~2 weeks untouched
 * 1.0 = 60+ days untouched (maximum subtle attenuation)
 */
export function computeAgingFactor(mtimeMs: number, nowMs = Date.now()): number {
  const hours = Math.max(0, (nowMs - mtimeMs) / HOUR_MS);
  if (hours <= 1) return 0;

  const maxHours = 60 * 24;
  const factor = Math.log1p(hours - 1) / Math.log1p(maxHours);
  return Math.min(1, Math.max(0, factor));
}
