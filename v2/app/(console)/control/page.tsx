import type { Metadata } from "next";
import Link from "next/link";
import { BorderTable, borderRows, medianGap } from "@/components/app/border-price";
import { pct } from "@/components/app/seller-table";
import { Card, Kpi, Segments, dots } from "@/components/app/dash";
import { SignalChips, sellerHref } from "@/components/app/signal-chips";
import { isCoal, priceBook, sellerName, sellerStats, signalsOf, type SignalKind } from "@/lib/comex/analytics";
import { BORDER_BAND, REFS } from "@/lib/comex/benchmark";
import { allTrades } from "@/lib/comex/history";
import { fmtDateTime, fmtMoney, fmtT } from "@/lib/format";

export const metadata: Metadata = { title: "Хяналтын самбар" };
export const dynamic = "force-dynamic";

/** One colour per seller, biggest first; the same colours are used in the day chart and the share ring. */
const SELLER_COLORS = ["#14152e", "#2050e0", "#93aaf7", "#a9b0cc"];
const colorAt = (i: number) => SELLER_COLORS[Math.min(i, SELLER_COLORS.length - 1)];

const REASON_LABEL: Record<SignalKind, string> = {
  at_floor: "Доод үнээрээ арилжсан",
  single_bidder: "Ганц худалдан авагч оролцсон",
  price_low: "Сарын медианаас доогуур",
  price_high: "Сарын медианаас дээгүүр",
};

export default async function ControlPage() {
  const { trades: all, snapshotAt, liveAt, liveError } = await allTrades();
  const coal = all.filter(isCoal);
  const book = priceBook(coal);
  const sellers = sellerStats(coal, book);
  const tonnes = coal.reduce((s, t) => s + (t.tonnes ?? 0), 0);
  const lots = coal.reduce((s, t) => s + (t.lots ?? 0), 0);
  const first = coal.at(-1)?.tradeDate ?? "—";
  const last = coal[0]?.tradeDate ?? "—";
  const flagged = coal.map((t) => ({ t, s: signalsOf(t, book) })).filter((x) => x.s.length > 0);

  const border = borderRows(coal);
  const below = border.compared.filter((x) => x.c.gap <= -BORDER_BAND);
  const typical = medianGap(border.compared);
  const belowT = below.reduce((s, x) => s + (x.t.tonnes ?? 0), 0);

  const sellerIndex = new Map(sellers.map((s, i) => [s.seller, i]));

  // tonnes per trading day, split by seller
  const dayMap = new Map<string, number[]>();
  for (const t of coal) {
    const row = dayMap.get(t.tradeDate) ?? sellers.map(() => 0);
    row[sellerIndex.get(sellerName(t)) ?? 0] += t.tonnes ?? 0;
    dayMap.set(t.tradeDate, row);
  }
  // a long history reads better by month; a short one by trading day
  const byMonth = dayMap.size > 31;
  const monthMap = new Map<string, number[]>();
  for (const [date, row] of dayMap) {
    const m = date.slice(0, 7);
    const acc = monthMap.get(m) ?? sellers.map(() => 0);
    row.forEach((v, i) => (acc[i] += v));
    monthMap.set(m, acc);
  }
  const days = [...(byMonth ? monthMap : dayMap).entries()].sort((a, b) => a[0].localeCompare(b[0])).slice(byMonth ? -12 : -24);
  const dayMax = Math.max(1, ...days.map(([, r]) => r.reduce((a, b) => a + b, 0)));

  // flagged trades per reason
  const reasonCount = new Map<SignalKind, number>();
  for (const { s } of flagged) for (const x of s) reasonCount.set(x.kind, (reasonCount.get(x.kind) ?? 0) + 1);
  const reasons = [...reasonCount.entries()].sort((a, b) => b[1] - a[1]);

  // share ring: the three biggest sellers get their own segment, the rest share one grey segment
  const R = 42;
  const C = 2 * Math.PI * R;
  const STROKE = 14;
  const GAP = 2;
  const restT = sellers.slice(2).reduce((a, x) => a + x.tonnes, 0);
  const parts = [...sellers.slice(0, 2).map((x, i) => ({ key: x.seller, t: x.tonnes, color: colorAt(i) })), ...(restT > 0 ? [{ key: "rest", t: restT, color: colorAt(2) }] : [])];
  const MIN = STROKE + GAP + 4;
  const raw = parts.map((p) => (p.t / Math.max(1, tonnes)) * C);
  const lens = raw.map((l) => Math.max(l, MIN));
  const over = lens.reduce((a, b) => a + b, 0) - C;
  if (over > 0 && lens.length) lens[lens.indexOf(Math.max(...lens))] -= over;
  let acc = 0;
  const arcs = parts.map((p, i) => {
    const arc = { key: p.key, color: p.color, dash: Math.max(0.01, lens[i] - STROKE - GAP), offset: acc + (STROKE + GAP) / 2 };
    acc += lens[i];
    return arc;
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-6 pb-2">
        <h1 className="text-2xl font-semibold tracking-tight">Хяналтын самбар</h1>
        <p className="rounded-full bg-white px-3.5 py-1.5 text-sm whitespace-nowrap text-neutral-700">
          {dots(first)} – {dots(last)}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Kpi label="Арилжсан тонн" value={`${fmtT(tonnes / 1e6, 2)} сая т`} hint={`${lots.toLocaleString("en-US")} лот`} />
        <Kpi label="Арилжаа" value={coal.length.toLocaleString("en-US")} hint={`${dayMap.size} арилжааны өдөр`} />
        <Kpi label="Анхаарах арилжаа" value={flagged.length} hint={`${coal.length.toLocaleString("en-US")} арилжаанаас`} tone="warn" />
        <Kpi label="Нийлүүлэлтийн баримттай лот" value={`0 / ${lots.toLocaleString("en-US")}`} hint={pct(0, lots)} />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
            <h2 className="text-base font-semibold">
              {byMonth ? "Сар бүрийн арилжсан тонн" : "Өдөр бүрийн арилжсан тонн"} <span className="ml-1 text-sm font-normal text-neutral-500">мянган т</span>
            </h2>
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-neutral-600">
              {sellers.slice(0, 1).map((s) => (
                <li key={s.seller} className="flex items-center gap-1.5">
                  <span className="size-2 rounded-full" style={{ backgroundColor: colorAt(0) }} />
                  {s.seller}
                </li>
              ))}
              {sellers.length > 1 && (
                <li className="flex items-center gap-1.5">
                  <span className="size-2 rounded-full" style={{ backgroundColor: colorAt(1) }} />
                  Бусад
                </li>
              )}
            </ul>
          </div>

          <div className="mt-7 flex gap-2">
            {days.map(([date, row]) => {
              const total = row.reduce((a, b) => a + b, 0);
              const parts = [row[0] ?? 0, row.slice(1).reduce((a, b) => a + b, 0)].map((v, i) => ({ v, i })).filter((p) => p.v > 0);
              return (
                <div key={date} className="flex min-w-0 flex-1 flex-col items-center" title={`${dots(date)}: ${fmtT(total, 0)} т`}>
                  <span className="text-xs font-medium text-neutral-700 tabular-nums">{Math.round(total / 1000).toLocaleString("en-US")}</span>
                  <div className="isolate mt-2 flex w-full max-w-7 flex-col justify-end overflow-hidden rounded-full bg-neutral-100" style={{ height: COL_H }}>
                    {[...parts].reverse().map((p, k, all) => {
                      const bottom = k === all.length - 1;
                      return (
                        <div
                          key={p.i}
                          className={`relative w-full shrink-0 ${k === 0 ? "rounded-full" : "rounded-b-full"}`}
                          style={{ height: Math.max(COL_W, (p.v / dayMax) * COL_H) + (bottom ? 0 : COL_OVERLAP), marginBottom: bottom ? 0 : -COL_OVERLAP, zIndex: all.length - k, backgroundColor: colorAt(p.i) }}
                        />
                      );
                    })}
                  </div>
                  <span className="mt-2.5 text-xs whitespace-nowrap text-neutral-500 tabular-nums">{dots(byMonth ? date : date.slice(5))}</span>
                </div>
              );
            })}
          </div>
        </Card>

        <Card>
          <div className="flex items-baseline justify-between">
            <h2 className="text-base font-semibold">Нийлүүлэгчид</h2>
            <Link href="/sellers" className="text-sm text-neutral-500 hover:text-neutral-900">
              Бүгд ({sellers.length}) →
            </Link>
          </div>
          <div className="relative mx-auto mt-5 size-44">
            <svg viewBox="0 0 100 100" className="size-full -rotate-90">
              <circle cx="50" cy="50" r={R} fill="none" stroke="#eff0f7" strokeWidth={STROKE} />
              {arcs.map((a) => (
                <circle key={a.key} cx="50" cy="50" r={R} fill="none" stroke={a.color} strokeWidth={STROKE} strokeLinecap="round" strokeDasharray={`${a.dash} ${C}`} strokeDashoffset={-a.offset} />
              ))}
            </svg>
            <div className="absolute inset-0 grid place-content-center text-center">
              <p className="text-xl font-semibold tracking-tight tabular-nums">{fmtT(tonnes / 1e6, 2)}</p>
              <p className="text-xs text-neutral-500">сая т</p>
            </div>
          </div>
          <ul className="mt-5 space-y-1">
            {sellers.slice(0, 5).map((s, i) => (
              <li key={s.seller} className="relative -mx-2 flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm hover:bg-neutral-50">
                <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: colorAt(Math.min(i, 2)) }} />
                <Link href={sellerHref(s.seller)} className="min-w-0 flex-1 truncate after:absolute after:inset-0" title={s.seller}>
                  {s.seller}
                </Link>
                <span className="font-medium tabular-nums">{pct(s.tonnes, tonnes)}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card>
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <h2 className="text-base font-semibold">Үнэ: бирж vs хилийн зах зээл</h2>
          <p className="text-sm text-neutral-500 tabular-nums">
            {REFS.length} эх сурвалжтай лавлах үнэ, {border.compared.length} арилжаа
          </p>
        </div>
        <div className="mt-5 grid gap-2 md:grid-cols-3">
          <Tile label="Ердийн зөрүү (медиан)" value={typical === undefined ? "—" : `${Math.round(typical * 100)}%`} hint="Хил давах тээвэр, агуулах, бүрдүүлэлтийн зардал орно" />
          <Tile label={`${Math.round(BORDER_BAND * 100)}%+ доогуур арилжаа`} value={below.length} hint={`${fmtT(belowT / 1e6, 1)} сая т: хяналтын нэгж харах ёстой`} warn />
          <Tile label="Харьцуулсан ангилал" value="3" hint="Баяжуулсан коксжих (3#), 5# түүхий, 1/3 коксжих" />
        </div>
        <div className="-mx-4 mt-6">
          <BorderTable rows={border.rows.slice(0, 14)} />
        </div>
      </Card>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            Анхаарах арилжаа
            <span className="text-sm font-normal text-neutral-400 tabular-nums">{flagged.length}</span>
          </h2>
          <ul className="mt-4 space-y-2">
            {flagged.slice(0, 12).map(({ t, s }) => (
              <li key={`${t.code}|${t.orderNo}`} className="relative grid grid-cols-[150px_minmax(0,1fr)_120px] items-center gap-x-5 gap-y-2 rounded-xl bg-neutral-50 px-4 py-3 text-sm hover:bg-neutral-100 2xl:grid-cols-[150px_200px_120px_minmax(0,1fr)]">
                <div>
                  <Link href={`/market/${encodeURIComponent(t.code)}`} className="font-mono text-[13px] font-medium after:absolute after:inset-0">
                    {t.code}
                  </Link>
                  <p className="text-xs text-neutral-500 tabular-nums">{dots(t.tradeDate)}</p>
                </div>
                <p className="truncate text-neutral-700">{sellerName(t)}</p>
                <p className="text-right font-medium whitespace-nowrap tabular-nums">{fmtMoney(t.price, t.currency)}</p>
                <SignalChips signals={s} className="col-span-3 2xl:col-span-1" />
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <h2 className="text-base font-semibold">Шалтгаан</h2>
          <ul className="mt-5 space-y-6">
            {reasons.map(([kind, n]) => (
              <li key={kind}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="text-neutral-700">{REASON_LABEL[kind]}</span>
                  <span className="whitespace-nowrap tabular-nums">
                    <b className="text-base font-semibold">{n}</b> <span className="text-neutral-400">/ {coal.length.toLocaleString("en-US")}</span>
                  </span>
                </div>
                {coal.length <= 60 ? (
                  <Segments filled={n} total={coal.length} color="#f59e0b" className="mt-2.5 flex-wrap" />
                ) : (
                  <div className="mt-2.5 h-7 overflow-hidden rounded-lg bg-neutral-100">
                    <div className="h-full rounded-lg bg-amber-500" style={{ width: `${(n / coal.length) * 100}%` }} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <p className="pt-2 text-xs text-neutral-400">
        Эх сурвалж: МХБ, comex.mse.mn арилжааны мэдээ. Түүх: {snapshotAt ? fmtDateTime(snapshotAt) : "—"} · Шууд: {liveError ? `уншигдсангүй (${liveError})` : fmtDateTime(liveAt)}
      </p>
    </div>
  );
}

const COL_H = 288;
const COL_OVERLAP = 28;
const COL_W = 28;

function Tile({ label, value, hint, warn }: { label: string; value: React.ReactNode; hint: string; warn?: boolean }) {
  return (
    <div className="rounded-xl bg-neutral-50 px-5 py-4">
      <p className="flex items-center gap-2 text-sm text-neutral-500">
        {warn && <span className="size-2 shrink-0 rounded-full bg-amber-500" />}
        {label}
      </p>
      <p className="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
      <p className="mt-1 text-[13px] text-neutral-500">{hint}</p>
    </div>
  );
}
