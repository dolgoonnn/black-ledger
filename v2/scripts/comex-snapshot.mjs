// Snapshot every public MSE trading report on comex.mse.mn into lib/fixtures/comex-history.json.
// Run: node --experimental-strip-types scripts/comex-snapshot.mjs
// Polite: one request at a time with a pause, honours 429 Retry-After, resumes from the existing file.

import { readFile, writeFile } from "node:fs/promises";

const { parseTradingDates, parseTradingDay, COMEX_ORIGIN } = await import(new URL("../lib/comex/parse.ts", import.meta.url).href);

const OUT = new URL("../lib/fixtures/comex-history.json", import.meta.url);
const UA = { "User-Agent": "BlackLedger/0.1 (+public trading reports reader)" };
const CONCURRENCY = 1;
const PAUSE_MS = 700;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(path) {
  for (let attempt = 1; ; attempt++) {
    try {
      await sleep(PAUSE_MS);
      const res = await fetch(`${COMEX_ORIGIN}${path}`, { headers: UA, signal: AbortSignal.timeout(15000) });
      if (res.status === 429) {
        const wait = Number(res.headers.get("retry-after")) || 30;
        console.log(`429 on ${path}, waiting ${wait}s`);
        await sleep(wait * 1000);
        throw new Error("HTTP 429");
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } catch (err) {
      if (attempt >= 6) throw new Error(`${path}: ${err.message}`);
      await sleep(2000 * attempt);
    }
  }
}

async function pool(items, fn) {
  const out = [];
  let i = 0;
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      while (i < items.length) {
        const k = i++;
        out[k] = await fn(items[k], k);
      }
    }),
  );
  return out;
}

const first = await get("/show_trading_infos");
const lastPage = Math.max(1, ...[...first.matchAll(/show_trading_infos\?page=(\d+)/g)].map((m) => Number(m[1])));
const pages = await pool(
  Array.from({ length: lastPage - 1 }, (_, i) => i + 2),
  (p) => get(`/show_trading_infos?page=${p}`),
);
const dates = [...new Set([first, ...pages].flatMap(parseTradingDates))].sort();

let prev = { days: {} };
try {
  prev = JSON.parse(await readFile(OUT, "utf8"));
} catch {
  /* first run */
}
// The newest two days are always re-read: a report can be posted late in the day.
const todo = dates.filter((d, i) => !(d in prev.days) || i >= dates.length - 2);
console.log(`${dates.length} trading days, ${todo.length} to fetch`);

const failed = [];
await pool(todo, async (d, k) => {
  try {
    const lots = parseTradingDay(await get(`/show_trading_infos/${d}`), `${COMEX_ORIGIN}/show_trading_infos/${d}`);
    // eslint-disable-next-line @typescript-eslint/no-unused-vars -- sourceUrl is rebuilt from the date
    prev.days[d] = lots.map(({ sourceUrl, ...rest }) => rest);
  } catch (err) {
    failed.push(d);
    console.error(err.message);
  }
  if (k % 50 === 0) console.log(`… ${k}/${todo.length}`);
});

const sorted = Object.fromEntries(Object.entries(prev.days).sort(([a], [b]) => a.localeCompare(b)));
await writeFile(OUT, JSON.stringify({ fetchedAt: new Date().toISOString(), failed, days: sorted }) + "\n");
const lots = Object.values(sorted).flat();
console.log(`saved ${Object.keys(sorted).length} days, ${lots.length} trades, ${failed.length} failed`);
