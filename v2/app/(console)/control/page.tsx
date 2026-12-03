import type { Metadata } from "next";
import Link from "next/link";
import { BorderTable, borderRows, medianGap } from "@/components/app/border-price";
import { SellerTable, pct } from "@/components/app/seller-table";
import { SignalChips } from "@/components/app/signal-chips";
import { isCoal, monthly, priceBook, sellerName, sellerStats, signalsOf } from "@/lib/comex/analytics";
import { BORDER_BAND, REFS } from "@/lib/comex/benchmark";
import { allTrades } from "@/lib/comex/history";
import { fmtDateTime, fmtMoney, fmtT } from "@/lib/format";

export const metadata: Metadata = { title: "Хяналтын самбар" };
export const dynamic = "force-dynamic";

/** Mongolian customs, coal exports January–October 2026 (same figure as the problem slide). */
const CUSTOMS_JAN_OCT_2026_T = 88_900_000;

export default async function ControlPage() {
  const { trades: all, snapshotAt, liveAt, liveError } = await allTrades();
  const coal = all.filter(isCoal);
  const book = priceBook(coal);
  const sellers = sellerStats(coal, book);
  const months = monthly(coal).slice(-24);
  const maxT = Math.max(1, ...months.map((m) => m.tonnes));
  const tonnes = coal.reduce((s, t) => s + (t.tonnes ?? 0), 0);
  const lots = coal.reduce((s, t) => s + (t.lots ?? 0), 0);
  const first = coal.at(-1)?.tradeDate ?? "—";
  const last = coal[0]?.tradeDate ?? "—";
  const ytd = coal.filter((t) => t.tradeDate >= "2026-01-01" && t.tradeDate <= "2026-10-31").reduce((s, t) => s + (t.tonnes ?? 0), 0);
  const border = borderRows(coal);
  const below = border.compared.filter((x) => x.c.gap <= -BORDER_BAND);
  const typical = medianGap(border.compared);
  const belowT = below.reduce((s, x) => s + (x.t.tonnes ?? 0), 0);
  const flagged = coal.map((t) => ({ t, s: signalsOf(t, book) })).filter((x) => x.s.length > 0);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Хяналтын самбар</h1>
        <p className="mt-1 max-w-3xl text-sm text-neutral-500">
          МХБ-ийн нийтэлсэн бүх нүүрсний арилжаа нэг дор: хэн, хэдэн тонн, ямар үнээр зарсан. Лот бүрийн нийлүүлэлтийн баримт энд тулгагдана. Одоогоор бүртгэлд 0 баримт: энэ бол пилотын эхлэх цэг.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Хамрах хугацаа" value={`${first.slice(0, 7)} – ${last.slice(0, 7)}`} hint={`${coal.length.toLocaleString("en-US")} арилжаа`} />
        <Stat label="Арилжсан лот" value={lots.toLocaleString("en-US")} hint={`${fmtT(tonnes / 1e6, 1)} сая т`} />
        <Stat label="Худалдагч" value={sellers.length} hint={`Эхний 5 нь ${pct(sellers.slice(0, 5).reduce((s, x) => s + x.tonnes, 0), tonnes)} тонныг зарсан`} />
        <Stat label="Нийлүүлэлтийн баримттай лот" value={`0 / ${lots.toLocaleString("en-US")}`} hint="Пилотод терминал, лаб, гааль, худалдан авагчаас" tone="warn" />
      </div>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold">Сар бүрийн арилжсан тонн</h2>
        <div className="rounded-lg border border-neutral-200 bg-white p-4">
          <div className="flex h-40 items-end gap-1">
            {months.map((m) => (
              <div key={m.month} className="group relative flex h-full flex-1 flex-col justify-end" title={`${m.month}: ${fmtT(m.tonnes, 0)} т, ${m.trades} арилжаа`}>
                <div className="rounded-t-sm bg-neutral-800 group-hover:bg-blue-600" style={{ height: `${(m.tonnes / maxT) * 100}%` }} />
              </div>
            ))}
          </div>
          <div className="mt-2 flex justify-between text-[11px] text-neutral-400 tabular-nums">
            <span>{months[0]?.month}</span>
            <span>{months.at(-1)?.month}</span>
          </div>
        </div>
        {ytd > 0 && (
          <p className="text-sm text-neutral-600">
            2026 оны 1–10 сард биржээр <b className="tabular-nums">{fmtT(ytd / 1e6, 1)} сая т</b> арилжсан. Гаалийн экспорт мөн хугацаанд {fmtT(CUSTOMS_JAN_OCT_2026_T / 1e6, 1)} сая т.
            Арилжсан тонн бүр нийлүүлэгдсэнийг лотоор нь харуулах бүртгэл одоогоор алга.
          </p>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold">Үнэ: бирж vs хилийн зах зээл</h2>
        <p className="max-w-3xl text-xs text-neutral-500">
          2023 оноос өмнө ЭТТ нүүрсээ «уурхайн амны үнээр» зарж, зах зээлийн үнээс доогуур үнэлсэн гэж буруутгагдсан (CMI U4 Brief 2024:4). Одоо биржийн үнэ бүр ил тул
          Ганцмодын зах зээлийн үнэтэй (НӨАТ-гүй) арилжаа бүрийг харьцуулж болно. {REFS.length} эх сурвалжтай лавлах үнэ, {border.compared.length} арилжаа.
        </p>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          <Stat label="Ердийн зөрүү (медиан)" value={typical === undefined ? "—" : `${Math.round(typical * 100)}%`} hint="Хил давах тээвэр, агуулах, бүрдүүлэлтийн зардал орно" />
          <Stat label={`${Math.round(BORDER_BAND * 100)}%+ доогуур арилжаа`} value={below.length} hint={`${fmtT(belowT / 1e6, 1)} сая т: хяналтын нэгж харах ёстой`} tone="warn" />
          <Stat label="Харьцуулсан ангилал" value="3" hint="Баяжуулсан коксжих (3#), 5# түүхий, 1/3 коксжих" />
        </div>
        <BorderTable rows={border.rows.slice(0, 14)} />
      </section>

      <section className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 className="text-sm font-semibold">Худалдагчид</h2>
          <Link href="/sellers" className="text-sm text-neutral-500 hover:text-neutral-900">
            Бүгд ({sellers.length}) →
          </Link>
        </div>
        <SellerTable rows={sellers.slice(0, 10)} total={tonnes} />
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold">Анхаарах арилжаа ({flagged.length})</h2>
        <p className="text-xs text-neutral-500">Нийтэлсэн тоон дээрх дүрмүүд: ганц худалдан авагч, доод үнээр, тухайн сарын ижил ангиллын медианаас 20%+ зөрсөн үнэ. Зөрчил гэсэн үг биш: хяналтын нэгж харах ёстой жагсаалт.</p>
        <div className="overflow-x-auto rounded-lg border border-neutral-200 bg-white">
          <table className="w-full text-sm">
            <tbody>
              {flagged.slice(0, 12).map(({ t, s }) => (
                <tr key={`${t.code}|${t.orderNo}`} className="group relative border-b border-neutral-100 last:border-0 hover:bg-neutral-50">
                  <td className="px-4 py-3 whitespace-nowrap">
                    <Link href={`/market/${encodeURIComponent(t.code)}`} className="font-mono text-[13px] font-medium after:absolute after:inset-0">
                      {t.code}
                    </Link>
                    <p className="text-xs text-neutral-500">{t.tradeDate}</p>
                  </td>
                  <td className="px-4 py-3 text-neutral-700">{sellerName(t)}</td>
                  <td className="px-4 py-3 text-right whitespace-nowrap tabular-nums">
                    {fmtMoney(t.price, t.currency)}
                    {t.floorPrice !== undefined && <p className="text-xs text-neutral-500">доод {fmtMoney(t.floorPrice, t.currency)}</p>}
                  </td>
                  <td className="px-4 py-3">
                    <SignalChips signals={s} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <p className="text-xs text-neutral-400">
        Эх сурвалж: МХБ, comex.mse.mn арилжааны мэдээ. Түүх: {snapshotAt ? fmtDateTime(snapshotAt) : "—"} · Шууд: {liveError ? `уншигдсангүй (${liveError})` : fmtDateTime(liveAt)}
      </p>
    </div>
  );
}

function Stat({ label, value, hint, tone }: { label: string; value: React.ReactNode; hint: string; tone?: "warn" }) {
  return (
    <div className="min-w-0 rounded-lg border border-neutral-200 bg-white p-4">
      <p className="text-xs text-neutral-500">{label}</p>
      <p className={`mt-1 truncate text-2xl font-semibold tracking-tight tabular-nums ${tone === "warn" ? "text-amber-700" : ""}`}>{value}</p>
      <p className="mt-1 text-xs text-neutral-400">{hint}</p>
    </div>
  );
}
