// Rule-based views over published trades: per seller, per month, and signals worth a look.
// Pure functions over ComexLot[]; nothing here fetches or knows where the trades came from.

import type { ComexLot } from "./parse";

export const tradeKey = (t: Pick<ComexLot, "code" | "orderNo">) => `${t.code}|${t.orderNo}`;

/** History first, live feed on top: a re-published day replaces its snapshot rows. Newest first. */
export function mergeTrades(history: ComexLot[], recent: ComexLot[]): ComexLot[] {
  const byKey = new Map<string, ComexLot>();
  for (const t of history) byKey.set(tradeKey(t), t);
  for (const t of recent) byKey.set(tradeKey(t), t);
  return [...byKey.values()].sort((a, b) => b.tradeDate.localeCompare(a.tradeDate) || a.code.localeCompare(b.code));
}

export const isCoal = (t: ComexLot) => t.product === "Нүүрс";

/** One spelling per company: the reports vary in quotes, spacing and case of the legal form. */
export function sellerName(t: Pick<ComexLot, "seller">): string {
  const n = t.seller
    .replace(/["“”«»'`]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\s+(ххк|хк|компани)$/i, (m) => m.toUpperCase());
  return n || "Тодорхойгүй";
}

// ---------- Signals: rule-based, from published fields only ----------

export type SignalKind = "single_bidder" | "at_floor" | "price_low" | "price_high";

export interface Signal {
  kind: SignalKind;
  label: string;
}

/** Median traded price for the same category and currency in the same month. */
export type PriceBook = Map<string, number>;

const priceKey = (t: ComexLot) => `${t.category}|${t.currency}|${t.tradeDate.slice(0, 7)}`;

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export function priceBook(trades: ComexLot[]): PriceBook {
  const groups = new Map<string, number[]>();
  for (const t of trades) {
    if (t.price === undefined) continue;
    const k = priceKey(t);
    const g = groups.get(k);
    if (g) g.push(t.price);
    else groups.set(k, [t.price]);
  }
  const book: PriceBook = new Map();
  // A median of fewer than 3 trades says nothing about the market.
  for (const [k, xs] of groups) if (xs.length >= 3) book.set(k, median(xs));
  return book;
}

/** How far a price may sit from the month's median for its category before it is flagged. */
export const PRICE_BAND = 0.2;

export function signalsOf(t: ComexLot, book: PriceBook): Signal[] {
  const out: Signal[] = [];
  if (t.bidders === 1) out.push({ kind: "single_bidder", label: "Ганц худалдан авагч оролцсон" });
  if (t.price !== undefined && t.floorPrice !== undefined && t.price <= t.floorPrice) out.push({ kind: "at_floor", label: "Доод үнээрээ арилжсан" });
  const med = book.get(priceKey(t));
  if (t.price !== undefined && med) {
    const d = t.price / med - 1;
    if (d <= -PRICE_BAND) out.push({ kind: "price_low", label: `Сарын медианаас ${Math.round(-d * 100)}% доогуур` });
    if (d >= PRICE_BAND) out.push({ kind: "price_high", label: `Сарын медианаас ${Math.round(d * 100)}% дээгүүр` });
  }
  return out;
}

// ---------- Aggregates ----------

export interface SellerStats {
  seller: string;
  trades: number;
  lots: number;
  tonnes: number;
  value: Record<string, number>;
  first: string;
  last: string;
  categories: string[];
  flagged: number;
}

export function sellerStats(trades: ComexLot[], book: PriceBook): SellerStats[] {
  const by = new Map<string, SellerStats & { cats: Set<string> }>();
  for (const t of trades) {
    const name = sellerName(t);
    let s = by.get(name);
    if (!s) {
      s = { seller: name, trades: 0, lots: 0, tonnes: 0, value: {}, first: t.tradeDate, last: t.tradeDate, categories: [], flagged: 0, cats: new Set() };
      by.set(name, s);
    }
    s.trades += 1;
    s.lots += t.lots ?? 0;
    s.tonnes += t.tonnes ?? 0;
    if (t.totalValue !== undefined) s.value[t.currency] = (s.value[t.currency] ?? 0) + t.totalValue;
    if (t.tradeDate < s.first) s.first = t.tradeDate;
    if (t.tradeDate > s.last) s.last = t.tradeDate;
    if (t.category) s.cats.add(t.category);
    if (signalsOf(t, book).length > 0) s.flagged += 1;
  }
  return [...by.values()]
    .map(({ cats, ...s }) => ({ ...s, categories: [...cats] }))
    .sort((a, b) => b.tonnes - a.tonnes);
}

export interface MonthRow {
  month: string; // YYYY-MM
  trades: number;
  tonnes: number;
}

export function monthly(trades: ComexLot[]): MonthRow[] {
  const by = new Map<string, MonthRow>();
  for (const t of trades) {
    const m = t.tradeDate.slice(0, 7);
    const r = by.get(m) ?? { month: m, trades: 0, tonnes: 0 };
    r.trades += 1;
    r.tonnes += t.tonnes ?? 0;
    by.set(m, r);
  }
  return [...by.values()].sort((a, b) => a.month.localeCompare(b.month));
}
