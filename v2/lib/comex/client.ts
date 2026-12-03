import { COMEX_ORIGIN, parseTradingDates, parseTradingDay, type ComexLot } from "./parse";

/** Reports change once per trading day; 15 minutes keeps us polite and fresh enough. */
const REVALIDATE_S = 900;
const TIMEOUT_MS = 8000;

export interface ComexFeed {
  lots: ComexLot[];
  days: string[];
  fetchedAt: string;
  /** Days whose page could not be read. The feed is partial, not empty, when this is set. */
  failedDays: string[];
  error?: string;
}

async function page(path: string): Promise<string> {
  const res = await fetch(`${COMEX_ORIGIN}${path}`, {
    headers: { "User-Agent": "BlackLedger/0.1 (+public trading reports reader)", Accept: "text/html" },
    next: { revalidate: REVALIDATE_S },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`comex ${path}: HTTP ${res.status}`);
  return res.text();
}

/** Lots from the latest `days` trading days, newest first. Never throws: errors land in the feed. */
export async function recentComexLots(days = 10): Promise<ComexFeed> {
  const fetchedAt = new Date().toISOString();
  let dates: string[];
  try {
    dates = parseTradingDates(await page("/show_trading_infos")).slice(0, days);
  } catch (err) {
    return { lots: [], days: [], fetchedAt, failedDays: [], error: err instanceof Error ? err.message : String(err) };
  }
  const results = await Promise.allSettled(
    dates.map(async (d) => {
      const path = `/show_trading_infos/${d}`;
      return parseTradingDay(await page(path), `${COMEX_ORIGIN}${path}`);
    }),
  );
  const failedDays = dates.filter((_, i) => results[i].status === "rejected");
  const lots = results.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
  return { lots, days: dates, fetchedAt, failedDays };
}
