import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ChevronRight, ExternalLink, Info } from "lucide-react";
import { BorderCard } from "@/components/app/border-price";
import { SignalChips, sellerHref } from "@/components/app/signal-chips";
import { StatusBadge } from "@/components/app/status-badge";
import { isCoal, priceBook, signalsOf, type Signal } from "@/lib/comex/analytics";
import { compareToBorder } from "@/lib/comex/benchmark";
import { allTrades } from "@/lib/comex/history";
import { DEMO_CODE, demoTrade, tradeDocs, tradeFromComex, type Trade } from "@/lib/comex/orders";
import { SLOT_SHORT } from "@/lib/domain/labels";
import { SLOTS } from "@/lib/domain/types";
import { fmtMoney, fmtT } from "@/lib/format";
import { service } from "@/lib/service";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }): Promise<Metadata> {
  const code = decodeURIComponent((await params).code);
  return { title: code === DEMO_CODE ? "Демо арилжаа" : code };
}

async function load(code: string): Promise<{ trade: Trade; signals: Signal[] } | undefined> {
  if (code === DEMO_CODE) return { trade: demoTrade(service().listLots()), signals: [] };
  const { trades } = await allTrades();
  const order = trades.find((l) => l.code === code);
  if (!order) return undefined;
  return { trade: tradeFromComex(order), signals: signalsOf(order, priceBook(trades.filter(isCoal))) };
}

export default async function TradePage({ params }: { params: Promise<{ code: string }> }) {
  const found = await load(decodeURIComponent((await params).code));
  if (!found) notFound();
  const { trade, signals } = found;
  const { order, demo } = trade;
  const docs = tradeDocs(trade);
  const border = demo ? undefined : compareToBorder(order);

  return (
    <div className="space-y-6">
      <div>
        <Link href="/market" className="inline-flex items-center gap-1 text-sm text-neutral-500 hover:text-neutral-900">
          <ArrowLeft className="size-3.5" /> Арилжааны бүртгэл
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="font-mono text-xl font-semibold tracking-tight">{demo ? "Демо арилжаа" : order.code}</h1>
          {demo && <span className="rounded bg-blue-600 px-1.5 text-xs font-medium text-white">Демо</span>}
          {!demo && order.sourceUrl && (
            <a href={order.sourceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm text-neutral-500 hover:text-neutral-900">
              comex дээр <ExternalLink className="size-3.5" />
            </a>
          )}
        </div>
        <p className="mt-1 text-sm text-neutral-500">
          {[order.tradeDate, order.contractType, demo ? undefined : `№${order.orderNo}`, order.category].filter(Boolean).join(" · ")}
        </p>
        {(
          <p className="mt-1 text-sm">
            <span className="text-neutral-500">Худалдагч: </span>
            <Link href={sellerHref(order.seller)} className="font-medium text-neutral-900 underline underline-offset-4">
              {order.seller || "Тодорхойгүй"}
            </Link>
            {order.bidders !== undefined && <span className="text-neutral-500"> · {order.bidders} худалдан авагч оролцсон</span>}
          </p>
        )}
        <SignalChips signals={signals} className="mt-2" />
      </div>

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Term k="Лот" v={`${trade.lots.length} × ${fmtT(trade.lots[0]?.quantityT ?? 6400, 0)} т`} />
        <Term k="Нийт" v={`${fmtT(order.tonnes, 0)} т`} />
        <Term k="Үнэ / т" v={fmtMoney(order.price, order.currency)} sub={order.floorPrice !== undefined ? `доод ${fmtMoney(order.floorPrice, order.currency)}` : undefined} />
        <Term k="Баримт" v={`${docs.received} / ${docs.expected}`} sub="лот бүрт 4" />
      </dl>

      {border && <BorderCard c={border} />}

      <div className="rounded-lg border border-neutral-200 bg-white px-4 py-3 text-sm">
        <p className="text-xs text-neutral-500">Чанарын нөхцөл{demo ? "" : " (МХБ-ийн зарласнаар)"}</p>
        <p className="mt-1 text-neutral-800">{order.specText || "—"}</p>
      </div>

      {!demo && (
        <div className="flex gap-2 rounded-lg border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm text-neutral-700">
          <Info className="mt-0.5 size-4 shrink-0 text-neutral-500" />
          <p>
            Бодит арилжаа. Лот бүрийн терминал, лаборатори, гааль, худалдан авагчийн баримт пилотод энд шууд ирнэ. Одоогоор 0 баримт.{" "}
            <Link href={`/market/${DEMO_CODE}`} className="font-medium text-neutral-900 underline underline-offset-4">
              Баримт ирэхэд юу болохыг демо арилжаагаас харна уу.
            </Link>
          </p>
        </div>
      )}

      <div className="overflow-x-auto rounded-lg border border-neutral-200 bg-white">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-neutral-200 text-left text-xs text-neutral-500">
              <th className="px-4 py-2 font-medium">Лот</th>
              <th className="px-4 py-2 font-medium">Төлөв</th>
              <th className="px-4 py-2 font-medium">Баримт</th>
              <th className="px-4 py-2 text-right font-medium">Тоо хэмжээ</th>
              <th className="w-8" />
            </tr>
          </thead>
          <tbody>
            {trade.lots.map((l) => (
              <tr key={l.id} className={cn("group relative border-b border-neutral-100 last:border-0", l.summary && "hover:bg-neutral-50")}>
                <td className="px-4 py-3 font-mono text-[13px]">
                  {l.summary ? (
                    <Link href={`/lots/${l.id}`} className="font-medium text-neutral-900 after:absolute after:inset-0">
                      {l.id}
                    </Link>
                  ) : (
                    <span className="text-neutral-700">{l.id}</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  {l.summary ? <StatusBadge status={l.summary.status} /> : <span className="text-xs text-neutral-500">Баримт хүлээгдэж байна</span>}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <div className="flex gap-0.5">
                      {SLOTS.map((s, i) => (
                        <span key={s} title={SLOT_SHORT[s]} className={cn("h-1.5 w-3 rounded-sm", i < l.docsReceived ? "bg-neutral-800" : "bg-neutral-200")} />
                      ))}
                    </div>
                    <span className="text-xs text-neutral-500 tabular-nums">{l.docsReceived}/4</span>
                  </div>
                </td>
                <td className="px-4 py-3 text-right tabular-nums">{fmtT(l.quantityT, 0)} т</td>
                <td className="pr-3 text-neutral-300 group-hover:text-neutral-500">{l.summary && <ChevronRight className="size-4" />}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Term({ k, v, sub }: { k: string; v: string; sub?: string }) {
  return (
    <div className="min-w-0 rounded-lg border border-neutral-200 bg-white p-4">
      <dt className="text-xs text-neutral-500">{k}</dt>
      <dd className="mt-1 truncate text-lg font-semibold tabular-nums">{v}</dd>
      {sub && <dd className="text-xs text-neutral-400">{sub}</dd>}
    </div>
  );
}
