// Compare exchange prices with what the same coal fetched across the border.
//
// MSE coal is sold "delivered to Ganqimaodu border port, excluding VAT". The China-side market
// quotes Mongolian coal "ex-stock Ganqimaodu, including 13% VAT". Taking the VAT off gives the
// nearest like-for-like reference there is in public data. What is left in a gap: yard and
// clearance costs on the Chinese side, quality differences inside a grade, and timing.
// A gap is a reason to look, never a finding.

import raw from "../fixtures/price-benchmarks.json";
import type { ComexLot } from "./parse";

export type Grade = "washed" | "raw5" | "third" | "thermal";

export const GRADE_LABEL: Record<Grade, string> = {
  washed: "Баяжуулсан коксжих",
  raw5: "Коксжих, түүхий (5#)",
  third: "1/3 коксжих",
  thermal: "Эрчим хүчний",
};

/** MSE category → border-market grade. Only categories with a clear match are compared. */
const CATEGORY_GRADE: Record<string, Grade> = {
  "Баяжуулсан коксжих нүүрс": "washed",
  "Дэгдэмхий бодис дунд, коксжих нүүрс": "raw5",
  "1/3 коксжих нүүрс": "third",
  "Эрчим хүчний нүүрс /Битумт, үл барьцалдах нүүрс/": "thermal",
};

export const gradeOf = (category: string): Grade | undefined => CATEGORY_GRADE[category];

export interface RefPoint {
  date: string; // YYYY-MM-DD
  grade: Grade;
  price: number;
  currency: "CNY" | "USD";
  vat: boolean;
  basis: string;
  source: string;
  url: string;
  quote: string;
}

export const VAT = 0.13;
/** A reference older or newer than this says nothing about the day's market. */
export const MAX_DAYS = 31;

const GRADES = new Set<string>(Object.keys(GRADE_LABEL));

function isRef(v: unknown): v is RefPoint {
  if (typeof v !== "object" || v === null) return false;
  const r = v as Record<string, unknown>;
  return (
    typeof r.date === "string" &&
    typeof r.grade === "string" &&
    GRADES.has(r.grade) &&
    typeof r.price === "number" &&
    (r.currency === "CNY" || r.currency === "USD") &&
    typeof r.vat === "boolean" &&
    typeof r.basis === "string" &&
    typeof r.source === "string" &&
    typeof r.url === "string" &&
    typeof r.quote === "string"
  );
}

function isFx(v: unknown): v is Record<string, number> {
  return typeof v === "object" && v !== null && Object.values(v).every((x) => typeof x === "number");
}

const data: unknown = raw;
const root = typeof data === "object" && data !== null ? (data as Record<string, unknown>) : {};

export const REFS: RefPoint[] = Array.isArray(root.points) ? root.points.filter(isRef).sort((a, b) => a.date.localeCompare(b.date)) : [];
/** Monthly average USD→CNY (ECB reference rates). */
export const USD_CNY: Record<string, number> = isFx(root.usdCny) ? root.usdCny : {};

/** Price in CNY per tonne, VAT excluded. Undefined when the month's rate is missing. */
export function cnyExVat(price: number, currency: string, vat: boolean, month: string, fx: Record<string, number> = USD_CNY): number | undefined {
  const rate = currency === "CNY" ? 1 : currency === "USD" ? fx[month] : undefined;
  if (rate === undefined) return undefined;
  return (price * rate) / (vat ? 1 + VAT : 1);
}

const dayDiff = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) / 86_400_000;

export interface PriceCompare {
  ref: RefPoint;
  /** Trade price, CNY/t, VAT excluded. */
  tradeCny: number;
  /** Border-market price, CNY/t, VAT excluded. */
  refCny: number;
  /** tradeCny / refCny − 1. Negative: sold below the border market. */
  gap: number;
  days: number;
}

/** Nearest border-market quote of the same grade within MAX_DAYS. */
export function compareToBorder(t: ComexLot, refs: RefPoint[] = REFS, fx: Record<string, number> = USD_CNY): PriceCompare | undefined {
  const grade = gradeOf(t.category);
  if (!grade || t.price === undefined) return undefined;
  let best: RefPoint | undefined;
  let bestDays = Infinity;
  for (const r of refs) {
    if (r.grade !== grade) continue;
    const d = dayDiff(r.date, t.tradeDate);
    if (d < bestDays) {
      best = r;
      bestDays = d;
    }
  }
  if (!best || bestDays > MAX_DAYS) return undefined;
  const tradeCny = cnyExVat(t.price, t.currency, false, t.tradeDate.slice(0, 7), fx);
  const refCny = cnyExVat(best.price, best.currency, best.vat, best.date.slice(0, 7), fx);
  if (tradeCny === undefined || refCny === undefined) return undefined;
  return { ref: best, tradeCny, refCny, gap: tradeCny / refCny - 1, days: Math.round(bestDays) };
}

/**
 * How far below the border market a trade may sit before it is listed for a look. The typical gap
 * across 2023–2026 is about 12%, which carries cross-border trucking, yard and clearance costs, so
 * only a gap well past that is worth a look.
 */
export const BORDER_BAND = 0.25;
