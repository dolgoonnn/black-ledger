import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ChevronRight, ExternalLink } from "lucide-react";
import { Card, Kpi, Segments, dots } from "@/components/app/dash";
import { DemoSellerProfile } from "@/components/app/demo-seller-profile";
import { SignalChips } from "@/components/app/signal-chips";
import { service } from "@/lib/service";
import { isCoal, monthly, priceBook, sellerName, signalsOf } from "@/lib/comex/analytics";
import { allTrades } from "@/lib/comex/history";
import { fmtMoney, fmtT } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ name: string }> }): Promise<Metadata> {
  return { title: decodeURIComponent((await params).name) };
}

export default async function SellerPage({ params }: { params: Promise<{ name: string }> }) {
  const name = decodeURIComponent((await params).name);
  const demo = await service().listLots();
  const demoSeller = demo[0]?.seller ?? "";
  const demoLots = await Promise.all(demo.filter((l) => l.seller === name).map((l) => service().getLot(l.lotId)));
  if (demoLots.length > 0) return <DemoSellerProfile name={name} lots={demoLots} />;
  const coal = (await allTrades()).trades.filter(isCoal);
  const book = priceBook(coal);
  const mine = coal.filter((t) => sellerName(t) === name);
  if (mine.length === 0) notFound();

  const lots = mine.reduce((s, t) => s + (t.lots ?? 0), 0);
  const tonnes = mine.reduce((s, t) => s + (t.tonnes ?? 0), 0);
  const market = coal.reduce((s, t) => s + (t.tonnes ?? 0), 0);
  const value = new Map<string, number>();
  for (const t of mine) if (t.totalValue !== undefined) value.set(t.currency, (value.get(t.currency) ?? 0) + t.totalValue);
  const singles = mine.filter((t) => t.bidders === 1).length;
  const withBidders = mine.filter((t) => t.bidders !== undefined).length;
  const months = monthly(mine).slice(-12);
  const maxT = Math.max(1, ...months.map((m) => m.tonnes));

  return (
    <div className="space-y-4 text-sm">
      <nav className="text-xs text-neutral-500">
        <Link href="/sellers" className="inline-flex items-center gap-1 hover:text-neutral-900">
          <ArrowLeft className="size-3.5" /> Нийлүүлэгчид
        </Link>
      </nav>

      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 pb-2">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{name}</h1>
          <p className="mt-1 text-neutral-500">МХБ-ийн нийтэлсэн мэдээгээр</p>
        </div>
        <p className="rounded-full bg-white px-3.5 py-1.5 whitespace-nowrap text-neutral-700 tabular-nums">
          {dots(mine.at(-1)?.tradeDate ?? "")} – {dots(mine[0]?.tradeDate ?? "")}
        </p>
      </div>

      <div className="flex items-start gap-3 rounded-2xl bg-white px-6 py-4">
        <span className="mt-1.5 size-2.5 shrink-0 rounded-full bg-amber-500" />
        <div>
          <p className="text-neutral-800">
            <b className="font-semibold text-neutral-900">Зарсан нь ил, нийлүүлсэн нь ил биш.</b> {lots.toLocaleString("en-US")} лотын аль нь ч терминал, лаборатори, гааль, худалдан авагчийн баримтаар батлагдаагүй.
          </p>
          <Link href={`/sellers/${encodeURIComponent(demoSeller)}`} className="mt-1 block w-fit font-medium text-neutral-900 underline underline-offset-4">
            Батлагдвал ингэж харагдана →
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Kpi label="Арилжаа · лот" value={`${mine.length.toLocaleString("en-US")} · ${lots.toLocaleString("en-US")}`} hint={`${fmtT(tonnes, 0)} т · зах зээлийн ${market ? Math.round((tonnes / market) * 100) : 0}%`} />
        <Kpi
          label="Гэрээний дүн"
          value={
            value.size === 0 ? (
              "—"
            ) : (
              <span className="flex gap-8">
                {[...value].map(([c, v]) => (
                  <span key={c} className="flex flex-col">
                    {(v / 1e6).toLocaleString("en-US", { maximumFractionDigits: 1 })}
                    <span className="mt-1.5 text-sm font-normal tracking-normal text-neutral-500">сая {c}</span>
                  </span>
                ))}
              </span>
            )
          }
        />
        <Kpi label="Ганц худалдан авагчтай" value={`${singles} / ${withBidders}`} hint="Оролцогчийн тоо нийтлэгдсэн арилжаанаас" />
        <Kpi label="Нийлүүлэлтийн баримт" value={`0 / ${lots.toLocaleString("en-US")} лот`} hint="Пилотод лот бүрт 4 баримт" tone="warn" />
      </div>

      {months.length > 1 && (
        <Card>
          <h2 className="text-base font-semibold">
            Сар бүрийн арилжсан тонн <span className="ml-1 text-sm font-normal text-neutral-500">мянган т</span>
          </h2>
          <div className="mt-6 flex gap-2">
            {months.map((m) => (
              <div key={m.month} className="flex flex-1 flex-col items-center" title={`${dots(m.month)}: ${fmtT(m.tonnes, 0)} т`}>
                <span className="text-xs font-medium text-neutral-700 tabular-nums">{Math.round(m.tonnes / 1000).toLocaleString("en-US")}</span>
                <div className="relative mt-2 h-44 w-full max-w-5 overflow-hidden rounded-full bg-neutral-100">
                  <div className="absolute inset-x-0 bottom-0 min-h-[8px] rounded-full bg-neutral-900" style={{ height: `${(m.tonnes / maxT) * 100}%` }} />
                </div>
                <span className="mt-2.5 text-xs text-neutral-500 tabular-nums">{dots(m.month)}</span>
              </div>
            ))}
          </div>
        </Card>
      )}

      <section className="rounded-2xl bg-white p-2">
        <div className={`${COLS} px-4 pt-3 pb-1 text-xs text-neutral-500`}>
          <span>Арилжаа</span>
          <span>Ангилал</span>
          <span className="text-right">Лот · тонн</span>
          <span className="text-right">Үнэ / т</span>
          <span className="text-right">Оролцогч</span>
          <span className="text-right">Баримт</span>
          <span />
        </div>
        <ul>
          {mine.map((t) => {
            const signals = signalsOf(t, book);
            const expected = (t.lots ?? 0) * 4;
            return (
              <li key={`${t.code}|${t.orderNo}`} className={`${COLS} group relative rounded-xl px-4 py-3 hover:bg-neutral-50`}>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Link href={`/market/${encodeURIComponent(t.code)}`} className="font-mono text-[14px] font-semibold text-neutral-900 after:absolute after:inset-0">
                      {t.code}
                    </Link>
                    {t.sourceUrl && (
                      <a href={t.sourceUrl} target="_blank" rel="noreferrer" className="relative z-10 text-neutral-400 hover:text-neutral-700" aria-label="comex дээр нээх">
                        <ExternalLink className="size-3" />
                      </a>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-neutral-500 tabular-nums">
                    {dots(t.tradeDate)} · {t.contractType}
                  </p>
                </div>
                <div className="min-w-0">
                  <p className="text-neutral-700">{t.category}</p>
                  {signals.length > 0 && <SignalChips signals={signals} className="mt-1.5" />}
                </div>
                <div className="text-right whitespace-nowrap text-neutral-700 tabular-nums">
                  {t.lots ?? "—"} лот
                  <p className="mt-0.5 text-xs text-neutral-500">{fmtT(t.tonnes, 0)} т</p>
                </div>
                <p className="text-right text-[15px] font-semibold whitespace-nowrap tabular-nums">{fmtMoney(t.price, t.currency)}</p>
                <p className="text-right text-neutral-700 tabular-nums">{t.bidders ?? "—"}</p>
                <div className="flex flex-col items-end gap-1.5">
                  <Segments filled={0} total={10} />
                  <p className="text-xs whitespace-nowrap text-neutral-400 tabular-nums">0 / {expected}</p>
                </div>
                <ChevronRight className="size-4 text-neutral-300 group-hover:text-neutral-500" />
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

const COLS = "grid grid-cols-[190px_minmax(0,1fr)_110px_130px_80px_110px_16px] items-center gap-x-6";
