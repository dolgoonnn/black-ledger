import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, ExternalLink } from "lucide-react";
import { Kpi, PageHead, Segments, dots } from "@/components/app/dash";
import { recentComexLots } from "@/lib/comex/client";
import { SignalChips } from "@/components/app/signal-chips";
import { priceBook, sellerName, signalsOf, type PriceBook } from "@/lib/comex/analytics";
import { demoTrade, tradeDocs, tradeFromComex, type Trade } from "@/lib/comex/orders";
import { fmtDateTime, fmtMoney, fmtT } from "@/lib/format";
import { service } from "@/lib/service";

export const metadata: Metadata = { title: "Арилжааны бүртгэл" };
export const dynamic = "force-dynamic";

const COLS = "grid grid-cols-[minmax(0,1fr)_200px_110px_150px_120px_16px] items-center gap-x-6";


export default async function MarketPage() {
  const feed = await recentComexLots(10);
  const trades = feed.lots.map(tradeFromComex);
  const demo = demoTrade(await service().listLots());
  const coal = feed.lots.filter((l) => l.product === "Нүүрс");
  const tonnes = coal.reduce((s, l) => s + (l.tonnes ?? 0), 0);
  const lotCount = trades.reduce((s, t) => s + t.lots.length, 0);
  const byCurrency = new Map<string, number>();
  for (const l of coal) if (l.totalValue !== undefined) byCurrency.set(l.currency, (byCurrency.get(l.currency) ?? 0) + l.totalValue);

  const book = priceBook(coal);

  // one group per trading day, newest first
  const groups = new Map<string, Trade[]>();
  for (const t of trades) groups.set(t.order.tradeDate, [...(groups.get(t.order.tradeDate) ?? []), t]);
  const days = [...groups.entries()].sort((a, b) => b[0].localeCompare(a[0]));

  return (
    <div className="space-y-4">
      <PageHead title="Арилжааны бүртгэл" aside={feed.days.length ? `${dots(feed.days.at(-1)!)} – ${dots(feed.days[0])}` : undefined} />

      {feed.error ? (
        <Notice>comex.mse.mn-ээс уншиж чадсангүй: {feed.error}. Демо арилжаа доор харагдана.</Notice>
      ) : (
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          <Kpi label="Арилжаа" value={trades.length} hint={`${feed.days.length} арилжааны өдөр`} />
          <Kpi label="Лот" value={lotCount.toLocaleString("en-US")} hint="Нэг лот = 6,400 т" />
          <Kpi label="Арилжсан тонн" value={`${fmtT(tonnes / 1e6, 2)} сая т`} hint="Гэрээгээр нийлүүлэх ёстой" />
          <Kpi
            label="Гэрээний дүн"
            value={
              byCurrency.size === 0 ? (
                "—"
              ) : (
                <span className="flex gap-8">
                  {[...byCurrency].map(([c, v]) => (
                    <span key={c} className="flex flex-col">
                      {(v / 1e6).toLocaleString("en-US", { maximumFractionDigits: 1 })}
                      <span className="mt-1.5 text-sm font-normal tracking-normal text-neutral-500">сая {c}</span>
                    </span>
                  ))}
                </span>
              )
            }
          />
        </div>
      )}

      {feed.failedDays.length > 0 && <Notice>Дараах өдрийн мэдээ уншигдсангүй: {feed.failedDays.map(dots).join(", ")}</Notice>}

      <div className={`${COLS} px-6 pt-4 text-xs text-neutral-500`}>
        <span>Худалдагч</span>
        <span>Арилжаа</span>
        <span className="text-right">Лот · тонн</span>
        <span className="text-right">Үнэ / т</span>
        <span className="text-right">Баримт</span>
        <span />
      </div>

      <Group title="Демо арилжаа">
        <Row trade={demo} />
      </Group>

      {days.map(([date, rows]) => (
        <Group key={date} title={dots(date)} summary={`${rows.length} арилжаа · ${fmtT(rows.reduce((a, t) => a + (t.order.tonnes ?? 0), 0), 0)} т`}>
          {rows.map((t) => (
            <Row key={`${t.order.code}-${t.order.orderNo}`} trade={t} book={book} />
          ))}
        </Group>
      ))}

      <p className="pt-2 text-xs text-neutral-400">
        Эх сурвалж: МХБ, Уул уурхайн бүтээгдэхүүний арилжааны мэдээ · 15 минут тутам шинэчилнэ · Сүүлд уншсан {dots(fmtDateTime(feed.fetchedAt))}
      </p>
    </div>
  );
}

function Group({ title, summary, children }: { title: string; summary?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl bg-white p-2">
      <div className="flex items-baseline justify-between px-4 pt-3 pb-2">
        <h2 className="text-base font-semibold tabular-nums">{title}</h2>
        {summary && <p className="text-sm text-neutral-500 tabular-nums">{summary}</p>}
      </div>
      <ul>{children}</ul>
    </section>
  );
}

function Row({ trade, book }: { trade: Trade; book?: PriceBook }) {
  const { order, demo } = trade;
  const docs = tradeDocs(trade);
  const seller = demo ? "Демо арилжаа" : sellerName(order);
  const signals = !demo && book ? signalsOf(order, book) : [];
  return (
    <li className={`${COLS} group relative rounded-xl px-4 py-3 text-sm hover:bg-neutral-50`}>
      <div className="flex min-w-0 items-center">
        <div className="min-w-0">
          <Link href={`/market/${encodeURIComponent(order.code)}`} className="text-[15px] font-semibold text-neutral-900 after:absolute after:inset-0">
            {seller}
          </Link>
          <p className="mt-0.5 text-[13px] text-neutral-500">{demo ? "Жишээ баримттай 4 лот · амьд демо" : order.category || order.product}</p>
          {signals.length > 0 && <SignalChips signals={signals} className="mt-1.5" />}
        </div>
      </div>
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[13px] text-neutral-700">{demo ? order.category || order.product : order.code}</span>
          {!demo && order.sourceUrl && (
            <a href={order.sourceUrl} target="_blank" rel="noreferrer" className="relative z-10 text-neutral-400 hover:text-neutral-700" aria-label="comex дээр нээх">
              <ExternalLink className="size-3" />
            </a>
          )}
        </div>
        <p className="mt-0.5 text-xs text-neutral-500">{demo ? order.productType : `${order.contractType} · №${order.orderNo}`}</p>
      </div>
      <div className="text-right whitespace-nowrap text-neutral-700 tabular-nums">
        {trade.lots.length} лот
        <p className="mt-0.5 text-xs text-neutral-500">{fmtT(order.tonnes, 0)} т</p>
      </div>
      <div className="text-right whitespace-nowrap tabular-nums">
        <span className="text-[15px] font-semibold text-neutral-900">{fmtMoney(order.price, order.currency)}</span>
        {order.floorPrice !== undefined && <p className="mt-0.5 text-xs text-neutral-500">доод {fmtMoney(order.floorPrice, order.currency)}</p>}
      </div>
      <div className="flex flex-col items-end gap-1.5">
        <Segments filled={docs.received > 0 ? Math.max(1, Math.round((docs.received / Math.max(1, docs.expected)) * 10)) : 0} total={10} />
        <p className="text-xs whitespace-nowrap tabular-nums">
          <span className={docs.received > 0 ? "font-semibold text-neutral-900" : "text-neutral-400"}>{docs.received}</span>
          <span className="text-neutral-400"> / {docs.expected}</span>
        </p>
      </div>
      <ChevronRight className="size-4 text-neutral-300 group-hover:text-neutral-500" />
    </li>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-start gap-2.5 rounded-2xl bg-white px-6 py-4 text-sm text-neutral-800">
      <span className="mt-1.5 size-2 shrink-0 rounded-full bg-amber-500" />
      <span>{children}</span>
    </p>
  );
}
