import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { DemoSellerProfile } from "@/components/app/demo-seller-profile";
import { SignalChips } from "@/components/app/signal-chips";
import { service } from "@/lib/service";
import { isCoal, monthly, priceBook, sellerName, signalsOf } from "@/lib/comex/analytics";
import { allTrades } from "@/lib/comex/history";
import { fmtMoney, fmtT } from "@/lib/format";

export const dynamic = "force-dynamic";

const DEMO_SELLER = service().listLots()[0]?.seller ?? "";

export async function generateMetadata({ params }: { params: Promise<{ name: string }> }): Promise<Metadata> {
  return { title: decodeURIComponent((await params).name) };
}

export default async function SellerPage({ params }: { params: Promise<{ name: string }> }) {
  const name = decodeURIComponent((await params).name);
  const demoLots = service()
    .listLots()
    .filter((l) => l.seller === name)
    .map((l) => service().getLot(l.lotId));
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
    <div className="space-y-6">
      <div>
        <Link href="/sellers" className="inline-flex items-center gap-1 text-sm text-neutral-500 hover:text-neutral-900">
          <ArrowLeft className="size-3.5" /> Худалдагчид
        </Link>
        <h1 className="mt-2 text-xl font-semibold tracking-tight">{name}</h1>
        <p className="mt-1 text-sm text-neutral-500">
          {mine.at(-1)?.tradeDate} – {mine[0]?.tradeDate} · МХБ-ийн нийтэлсэн мэдээгээр
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        <span>
          <b>Зарсан нь ил, нийлүүлсэн нь ил биш.</b> {lots} лотын аль нь ч терминал, лаборатори, гааль, худалдан авагчийн баримтаар батлагдаагүй.
        </span>
        <Link href={`/sellers/${encodeURIComponent(DEMO_SELLER)}`} className="font-medium underline underline-offset-4">
          Батлагдвал ингэж харагдана →
        </Link>
      </div>

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Term k="Арилжаа · лот" v={`${mine.length} · ${lots}`} sub={`${fmtT(tonnes, 0)} т · зах зээлийн ${market ? Math.round((tonnes / market) * 100) : 0}%`} />
        <Term k="Гэрээний дүн" v={[...value].map(([c, v]) => `${(v / 1e6).toLocaleString("en-US", { maximumFractionDigits: 1 })}M ${c}`).join(" · ") || "—"} />
        <Term k="Ганц худалдан авагчтай" v={`${singles} / ${withBidders}`} sub="Оролцогчийн тоо нийтлэгдсэн арилжаанаас" />
        <Term k="Нийлүүлэлтийн баримт" v={`0 / ${lots} лот`} sub="Пилотод лот бүрт 4 баримт" warn />
      </dl>

      {months.length > 1 && (
        <div className="rounded-lg border border-neutral-200 bg-white p-4">
          <p className="mb-3 text-xs text-neutral-500">Сар бүрийн арилжсан тонн</p>
          <div className="flex h-24 items-end gap-1">
            {months.map((m) => (
              <div key={m.month} className="flex h-full flex-1 flex-col justify-end" title={`${m.month}: ${fmtT(m.tonnes, 0)} т`}>
                <div className="rounded-t-sm bg-neutral-800" style={{ height: `${(m.tonnes / maxT) * 100}%` }} />
              </div>
            ))}
          </div>
          <div className="mt-2 flex justify-between text-[11px] text-neutral-400 tabular-nums">
            <span>{months[0]?.month}</span>
            <span>{months.at(-1)?.month}</span>
          </div>
        </div>
      )}

      <div className="overflow-x-auto rounded-lg border border-neutral-200 bg-white">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-neutral-200 text-left text-xs text-neutral-500">
              <th className="px-4 py-2 font-medium">Арилжаа</th>
              <th className="hidden px-4 py-2 font-medium md:table-cell">Ангилал</th>
              <th className="px-4 py-2 text-right font-medium">Лот · тонн</th>
              <th className="px-4 py-2 text-right font-medium">Үнэ / т</th>
              <th className="px-4 py-2 text-right font-medium">Оролцогч</th>
              <th className="px-4 py-2 font-medium">Баримт</th>
              <th className="px-4 py-2 font-medium">Анхаарах</th>
            </tr>
          </thead>
          <tbody>
            {mine.map((t) => (
              <tr key={`${t.code}|${t.orderNo}`} className="group relative border-b border-neutral-100 align-top last:border-0 hover:bg-neutral-50">
                <td className="px-4 py-3 whitespace-nowrap">
                  <div className="flex items-center gap-2">
                    <Link href={`/market/${encodeURIComponent(t.code)}`} className="font-mono text-[13px] font-medium after:absolute after:inset-0">
                      {t.code}
                    </Link>
                    {t.sourceUrl && (
                      <a href={t.sourceUrl} target="_blank" rel="noreferrer" className="relative z-10 text-neutral-400 hover:text-neutral-700" aria-label="comex дээр нээх">
                        <ExternalLink className="size-3" />
                      </a>
                    )}
                  </div>
                  <p className="text-xs text-neutral-500">
                    {t.tradeDate} · {t.contractType}
                  </p>
                </td>
                <td className="hidden px-4 py-3 text-neutral-700 md:table-cell">{t.category}</td>
                <td className="px-4 py-3 text-right whitespace-nowrap tabular-nums">
                  {t.lots ?? "—"} лот<p className="text-xs text-neutral-500">{fmtT(t.tonnes, 0)} т</p>
                </td>
                <td className="px-4 py-3 text-right whitespace-nowrap tabular-nums">{fmtMoney(t.price, t.currency)}</td>
                <td className="px-4 py-3 text-right tabular-nums">{t.bidders ?? "—"}</td>
                <td className="px-4 py-3 text-xs whitespace-nowrap text-neutral-500 tabular-nums">0/{(t.lots ?? 0) * 4}</td>
                <td className="px-4 py-3">
                  <SignalChips signals={signalsOf(t, book)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Term({ k, v, sub, warn }: { k: string; v: string; sub?: string; warn?: boolean }) {
  return (
    <div className="min-w-0 rounded-lg border border-neutral-200 bg-white p-4">
      <dt className="text-xs text-neutral-500">{k}</dt>
      <dd className={`mt-1 truncate text-lg font-semibold tabular-nums ${warn ? "text-amber-700" : ""}`}>{v}</dd>
      {sub && <dd className="text-xs text-neutral-400">{sub}</dd>}
    </div>
  );
}
