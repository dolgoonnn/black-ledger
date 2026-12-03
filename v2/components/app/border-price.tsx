import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { dots } from "@/components/app/dash";
import { BORDER_BAND, compareToBorder, GRADE_LABEL, type Grade, type PriceCompare } from "@/lib/comex/benchmark";
import type { ComexLot } from "@/lib/comex/parse";
import { cn } from "@/lib/utils";

const fmtCny = (n: number) => `¥${Math.round(n).toLocaleString("en-US")}`;
const fmtGap = (g: number) => `${g > 0 ? "+" : ""}${Math.round(g * 100)}%`;

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export interface BorderRow {
  grade: Grade;
  month: string;
  trades: number;
  tradeCny: number;
  refCny: number;
  gap: number;
}

export function medianGap(xs: { c: PriceCompare }[]): number | undefined {
  return xs.length ? median(xs.map((x) => x.c.gap)) : undefined;
}

/** Per grade and month: median exchange price vs median border-market quote, both CNY/t ex-VAT. */
export function borderRows(trades: ComexLot[]): { rows: BorderRow[]; compared: { t: ComexLot; c: PriceCompare }[] } {
  const compared = trades.flatMap((t) => {
    const c = compareToBorder(t);
    return c ? [{ t, c }] : [];
  });
  const groups = new Map<string, { grade: Grade; month: string; xs: PriceCompare[] }>();
  for (const { t, c } of compared) {
    const month = t.tradeDate.slice(0, 7);
    const k = `${c.ref.grade}|${month}`;
    const g = groups.get(k);
    if (g) g.xs.push(c);
    else groups.set(k, { grade: c.ref.grade, month, xs: [c] });
  }
  const rows: BorderRow[] = [...groups.values()].map(({ grade, month, xs }) => {
    const tradeCny = median(xs.map((c) => c.tradeCny));
    const refCny = median(xs.map((c) => c.refCny));
    return { grade, month, trades: xs.length, tradeCny, refCny, gap: tradeCny / refCny - 1 };
  });
  rows.sort((a, b) => b.month.localeCompare(a.month) || a.grade.localeCompare(b.grade));
  return { rows, compared };
}

/** Exchange price as a thick bar against the border-market price (the full width). */
function GapBar({ gap, h = 20, className = "w-44" }: { gap: number; h?: number; className?: string }) {
  const w = Math.max(0.04, Math.min(1, 1 + gap));
  const color = gap <= -BORDER_BAND ? "#dc2626" : "#14152e";
  const r = Math.round(h * 0.16);
  const step = Math.round(h * 0.38);
  return (
    <div className={cn("flex items-end gap-[2px]", className)} style={{ height: h }}>
      {[0.46, 0.62, 0.77].map((k) => (
        <span key={k} className="shrink-0" style={{ width: step, height: Math.round(h * k), borderRadius: r, backgroundColor: color }} />
      ))}
      <span className="h-full" style={{ flexGrow: w, flexBasis: 0, borderRadius: r, backgroundColor: color }} />
      {w < 0.99 && <span className="h-full bg-neutral-200" style={{ flexGrow: 1 - w, flexBasis: 0, borderRadius: r }} />}
    </div>
  );
}

const COLS = "grid grid-cols-[90px_minmax(0,1fr)_130px_130px_270px] items-center gap-x-6";

export function BorderTable({ rows }: { rows: BorderRow[] }) {
  return (
    <div>
      <div className={cn(COLS, "px-4 pb-1 text-xs text-neutral-500")}>
        <span>Сар</span>
        <span>Ангилал</span>
        <span className="text-right">Биржийн үнэ</span>
        <span className="text-right">Хилийн зах зээл</span>
        <span>Зөрүү</span>
      </div>
      <ul>
        {rows.map((r) => {
          const low = r.gap <= -BORDER_BAND;
          return (
            <li key={`${r.grade}|${r.month}`} className={cn(COLS, "rounded-xl px-4 py-2.5 text-sm")}>
              <span className="text-neutral-700 tabular-nums">{dots(r.month)}</span>
              <span className="min-w-0 text-neutral-900">
                {GRADE_LABEL[r.grade]} <span className="text-xs text-neutral-500">· {r.trades} арилжаа</span>
              </span>
              <span className="text-right text-[15px] font-semibold tabular-nums">{fmtCny(r.tradeCny)}</span>
              <span className="text-right text-neutral-500 tabular-nums">{fmtCny(r.refCny)}</span>
              <span className="flex items-center gap-3">
                <GapBar gap={r.gap} />
                <span className="flex w-16 items-center justify-end gap-1.5 tabular-nums">
                  {low && <span className="size-1.5 rounded-full bg-red-600" />}
                  <span className={low ? "font-semibold text-neutral-900" : "text-neutral-600"}>{fmtGap(r.gap)}</span>
                </span>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** One trade against the border market, with the quote it was compared to. */
export function BorderCard({ c }: { c: PriceCompare }) {
  const low = c.gap <= -BORDER_BAND;
  return (
    <section className="rounded-2xl bg-white p-6 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-2">
        <h2 className="text-base font-semibold">
          Хилийн зах зээлтэй харьцуулбал <span className="ml-1 text-sm font-normal text-neutral-500">Ганцмод, НӨАТ-гүй, юань/т</span>
        </h2>
        <p className="flex items-center gap-2.5 text-2xl font-semibold tracking-tight tabular-nums">
          {low && <span className="size-2.5 rounded-full bg-red-600" />}
          {fmtGap(c.gap)}
        </p>
      </div>
      <GapBar gap={c.gap} h={44} className="mt-4 w-full" />
      <div className="mt-3 flex justify-between gap-6 tabular-nums">
        <p className="text-neutral-600">
          Биржийн үнэ <span className="font-semibold text-neutral-900">{fmtCny(c.tradeCny)}</span>
        </p>
        <p className="text-neutral-600">
          Хилийн зах зээл <span className="font-semibold text-neutral-900">{fmtCny(c.refCny)}</span>
        </p>
      </div>
      <p className="mt-5 text-neutral-600">
        Лавлах үнэ: {GRADE_LABEL[c.ref.grade]}, {dots(c.ref.date)} ({c.days} хоногийн зөрүүтэй), {c.ref.basis}.
      </p>
      <Link href={c.ref.url} target="_blank" rel="noreferrer" className="mt-1 flex w-fit items-center gap-1 font-medium text-neutral-900 underline underline-offset-4">
        {c.ref.source} <ExternalLink className="size-3.5" />
      </Link>
      <p className="mt-3 text-xs text-neutral-500">Зөрүүнд Хятадын талын агуулах, бүрдүүлэлтийн зардал, чанарын ялгаа орно. Зөрчил гэсэн үг биш.</p>
    </section>
  );
}
