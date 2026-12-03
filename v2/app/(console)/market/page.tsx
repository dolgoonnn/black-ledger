import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, ExternalLink } from "lucide-react";
import { recentComexLots } from "@/lib/comex/client";
import { demoTrade, tradeDocs, tradeFromComex, type Trade } from "@/lib/comex/orders";
import { fmtDateTime, fmtMoney, fmtT } from "@/lib/format";
import { service } from "@/lib/service";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Арилжааны бүртгэл" };
export const dynamic = "force-dynamic";

export default async function MarketPage() {
  const feed = await recentComexLots(10);
  const trades = feed.lots.map(tradeFromComex);
  const demo = demoTrade(service().listLots());
  const coal = feed.lots.filter((l) => l.product === "Нүүрс");
  const tonnes = coal.reduce((s, l) => s + (l.tonnes ?? 0), 0);
  const lotCount = trades.reduce((s, t) => s + t.lots.length, 0);
  const byCurrency = new Map<string, number>();
  for (const l of coal) if (l.totalValue !== undefined) byCurrency.set(l.currency, (byCurrency.get(l.currency) ?? 0) + l.totalValue);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Арилжааны бүртгэл</h1>
        <p className="mt-1 text-sm text-neutral-500">
          Арилжаа → лот (6,400 т) → 4 баримт. Арилжааг МХБ-ийн нийтэд зарласан мэдээнээс comex.mse.mn-ээс шууд уншина. Лот бүрийн нийлүүлэлтийн баримт энд ирж тулгагдана.
        </p>
      </div>

      {feed.error ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          comex.mse.mn-ээс уншиж чадсангүй: {feed.error}. Демо арилжаа доор харагдана.
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Арилжааны өдөр" value={feed.days.length} hint={feed.days.length ? `${feed.days.at(-1)} – ${feed.days[0]}` : "—"} />
          <Stat label="Арилжаа / лот" value={`${trades.length} / ${lotCount}`} hint="Нэг лот = 6,400 т" />
          <Stat label="Арилжсан тонн" value={fmtT(tonnes, 0)} hint="Гэрээгээр нийлүүлэх ёстой" />
          <Stat
            label="Гэрээний дүн"
            value={
              byCurrency.size === 0
                ? "—"
                : [...byCurrency].map(([c, v]) => (
                    <span key={c} className="block text-lg leading-snug">
                      {(v / 1e6).toLocaleString("en-US", { maximumFractionDigits: 1 })}M {c}
                    </span>
                  ))
            }
            hint="Нийлүүлэлт нь тулгагдах ёстой дүн"
          />
        </div>
      )}

      {feed.failedDays.length > 0 && <p className="text-xs text-amber-700">Дараах өдрийн мэдээ уншигдсангүй: {feed.failedDays.join(", ")}</p>}

      <div className="overflow-x-auto rounded-lg border border-neutral-200 bg-white">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-neutral-200 text-left text-xs text-neutral-500">
              <th className="px-4 py-2 font-medium">Арилжаа</th>
              <th className="hidden px-4 py-2 font-medium md:table-cell">Ангилал</th>
              <th className="px-4 py-2 text-right font-medium">Лот · тонн</th>
              <th className="px-4 py-2 text-right font-medium">Үнэ / т</th>
              <th className="hidden px-4 py-2 font-medium lg:table-cell">Чанарын нөхцөл</th>
              <th className="px-4 py-2 font-medium">Баримт</th>
              <th className="w-8" />
            </tr>
          </thead>
          <tbody>
            <Row trade={demo} />
            {trades.map((t) => (
              <Row key={`${t.order.code}-${t.order.orderNo}`} trade={t} />
            ))}
          </tbody>
        </table>
      </div>

      <p className="text-xs text-neutral-400">
        Эх сурвалж: МХБ, Уул уурхайн бүтээгдэхүүний арилжааны мэдээ · 15 минут тутам шинэчилнэ · Сүүлд уншсан {fmtDateTime(feed.fetchedAt)}
      </p>
    </div>
  );
}

function Row({ trade }: { trade: Trade }) {
  const { order, demo } = trade;
  const docs = tradeDocs(trade);
  return (
    <tr className={cn("group relative border-b border-neutral-100 align-top last:border-0 hover:bg-neutral-50", demo && "bg-blue-50/40")}>
      <td className="px-4 py-3">
        <div className="flex items-center gap-2">
          <Link href={`/market/${encodeURIComponent(order.code)}`} className="font-mono text-[13px] font-medium text-neutral-900 after:absolute after:inset-0">
            {demo ? "Демо арилжаа" : order.code}
          </Link>
          {demo && <span className="rounded bg-blue-600 px-1.5 text-[11px] font-medium text-white">Демо</span>}
          {!demo && order.sourceUrl && (
            <a href={order.sourceUrl} target="_blank" rel="noreferrer" className="relative z-10 text-neutral-400 hover:text-neutral-700" aria-label="comex дээр нээх">
              <ExternalLink className="size-3" />
            </a>
          )}
        </div>
        <p className="text-xs text-neutral-500">{demo ? "Жишээ баримттай 4 лот · амьд демо" : `${order.tradeDate} · ${order.contractType} · №${order.orderNo}`}</p>
      </td>
      <td className="hidden px-4 py-3 text-neutral-700 md:table-cell">
        {order.category || order.product}
        <p className="text-xs text-neutral-500">{demo ? order.productType : order.seller}</p>
      </td>
      <td className="px-4 py-3 text-right whitespace-nowrap tabular-nums">
        {trade.lots.length} лот<p className="text-xs text-neutral-500">{fmtT(order.tonnes, 0)} т</p>
      </td>
      <td className="px-4 py-3 text-right whitespace-nowrap tabular-nums">
        {fmtMoney(order.price, order.currency)}
        {order.floorPrice !== undefined && <p className="text-xs text-neutral-500">доод {fmtMoney(order.floorPrice, order.currency)}</p>}
      </td>
      <td className="hidden max-w-sm px-4 py-3 text-xs text-neutral-600 lg:table-cell">{order.specText || "—"}</td>
      <td className="px-4 py-3 text-xs whitespace-nowrap text-neutral-500">
        <span className={cn("tabular-nums", docs.received > 0 && "font-medium text-neutral-900")}>
          {docs.received}/{docs.expected}
        </span>
        <div className="mt-1 h-1.5 w-20 overflow-hidden rounded-sm bg-neutral-200">
          <div className="h-full bg-neutral-800" style={{ width: `${docs.expected ? (docs.received / docs.expected) * 100 : 0}%` }} />
        </div>
      </td>
      <td className="pr-3 pt-3 text-neutral-300 group-hover:text-neutral-500">
        <ChevronRight className="size-4" />
      </td>
    </tr>
  );
}

function Stat({ label, value, hint }: { label: string; value: React.ReactNode; hint: string }) {
  return (
    <div className="min-w-0 rounded-lg border border-neutral-200 bg-white p-4">
      <p className="text-xs text-neutral-500">{label}</p>
      <p className="mt-1 truncate text-2xl font-semibold tracking-tight tabular-nums">{value}</p>
      <p className="mt-1 text-xs text-neutral-400">{hint}</p>
    </div>
  );
}
