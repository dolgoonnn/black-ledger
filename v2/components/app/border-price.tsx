import Link from "next/link";
import { ExternalLink } from "lucide-react";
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

/** Exchange price as a bar against the border-market price (the full width). */
function GapBar({ gap }: { gap: number }) {
  const w = Math.max(0, Math.min(1, 1 + gap));
  return (
    <div className="relative h-2 w-40 rounded-sm bg-neutral-200">
      <div className={cn("h-2 rounded-sm", gap <= -BORDER_BAND ? "bg-red-500" : "bg-neutral-800")} style={{ width: `${w * 100}%` }} />
    </div>
  );
}

export function BorderTable({ rows }: { rows: BorderRow[] }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-neutral-200 bg-white">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-neutral-200 text-left text-xs text-neutral-500">
            <th className="px-4 py-2 font-medium">Сар</th>
            <th className="px-4 py-2 font-medium">Ангилал</th>
            <th className="px-4 py-2 text-right font-medium">Биржийн үнэ</th>
            <th className="px-4 py-2 text-right font-medium">Хилийн зах зээл</th>
            <th className="px-4 py-2 font-medium">Зөрүү</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={`${r.grade}|${r.month}`} className="border-b border-neutral-100 last:border-0">
              <td className="px-4 py-2.5 tabular-nums">{r.month}</td>
              <td className="px-4 py-2.5 text-neutral-700">
                {GRADE_LABEL[r.grade]} <span className="text-xs text-neutral-400">· {r.trades} арилжаа</span>
              </td>
              <td className="px-4 py-2.5 text-right tabular-nums">{fmtCny(r.tradeCny)}</td>
              <td className="px-4 py-2.5 text-right text-neutral-500 tabular-nums">{fmtCny(r.refCny)}</td>
              <td className="px-4 py-2.5">
                <div className="flex items-center gap-3">
                  <GapBar gap={r.gap} />
                  <span className={cn("w-12 text-right tabular-nums", r.gap <= -BORDER_BAND ? "font-semibold text-red-700" : "text-neutral-600")}>{fmtGap(r.gap)}</span>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** One trade against the border market, with the quote it was compared to. */
export function BorderCard({ c }: { c: PriceCompare }) {
  const low = c.gap <= -BORDER_BAND;
  return (
    <div className={cn("rounded-lg border bg-white px-4 py-3 text-sm", low ? "border-red-200" : "border-neutral-200")}>
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <p className="text-xs text-neutral-500">Хилийн зах зээлтэй харьцуулбал (Ганцмод, НӨАТ-гүй, юань/т)</p>
        <p className={cn("text-lg font-semibold tabular-nums", low && "text-red-700")}>{fmtGap(c.gap)}</p>
      </div>
      <div className="mt-2 flex items-center gap-3">
        <GapBar gap={c.gap} />
        <span className="text-neutral-700 tabular-nums">
          {fmtCny(c.tradeCny)} <span className="text-neutral-400">vs</span> {fmtCny(c.refCny)}
        </span>
      </div>
      <p className="mt-2 text-xs text-neutral-500">
        Лавлах үнэ: {GRADE_LABEL[c.ref.grade]}, {c.ref.date} ({c.days} хоногийн зөрүүтэй), {c.ref.basis}.{" "}
        <Link href={c.ref.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 underline underline-offset-2">
          {c.ref.source} <ExternalLink className="size-3" />
        </Link>
      </p>
      <p className="mt-1 text-xs text-neutral-400">Зөрүүнд Хятадын талын агуулах, бүрдүүлэлтийн зардал, чанарын ялгаа орно. Зөрчил гэсэн үг биш.</p>
    </div>
  );
}
