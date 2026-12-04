import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Building2, CalendarDays, ChevronRight, ExternalLink, Package, Users, Weight, type LucideIcon } from "lucide-react";
import { Segments, dots } from "@/components/app/dash";
import { BorderCard } from "@/components/app/border-price";
import { SignalChips, sellerHref } from "@/components/app/signal-chips";
import { StatusBadge } from "@/components/app/status-badge";
import { isCoal, priceBook, signalsOf, type Signal } from "@/lib/comex/analytics";
import { compareToBorder } from "@/lib/comex/benchmark";
import { allTrades } from "@/lib/comex/history";
import { DEMO_CODE, demoTrade, tradeDocs, tradeFromComex, type Trade } from "@/lib/comex/orders";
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
  if (code === DEMO_CODE) return { trade: demoTrade(await service().listLots()), signals: [] };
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
    <div className="space-y-4 text-sm">
      <nav className="text-xs text-neutral-500">
        <Link href="/market" className="inline-flex items-center gap-1 hover:text-neutral-900">
          <ArrowLeft className="size-3.5" /> Арилжааны бүртгэл
        </Link>
      </nav>

      <header className="rounded-2xl bg-white p-2">
        <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-3 px-4 pt-3 pb-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-4">
              <h1 className={cn("text-2xl font-semibold tracking-tight", !demo && "font-mono")}>{demo ? "Демо арилжаа" : order.code}</h1>
              {!demo && order.sourceUrl && (
                <a href={order.sourceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-neutral-500 hover:text-neutral-900">
                  comex дээр <ExternalLink className="size-3.5" />
                </a>
              )}
            </div>
            <p className="mt-1.5 text-neutral-500">{[order.category, order.contractType, demo ? undefined : `№${order.orderNo}`].filter(Boolean).join(" · ")}</p>
            <SignalChips signals={signals} className="mt-2.5" />
          </div>
          <div className="text-right whitespace-nowrap tabular-nums">
            <p className="text-2xl font-semibold tracking-tight">{fmtMoney(order.price, order.currency)}</p>
            <p className="mt-1 text-neutral-500">{order.floorPrice !== undefined ? `доод ${fmtMoney(order.floorPrice, order.currency)}` : "Үнэ / т"}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-10 gap-y-2 rounded-xl bg-neutral-50 px-4 py-3">
          {order.tradeDate && <Term icon={CalendarDays} k="Огноо" v={dots(order.tradeDate)} />}
          <p className="flex items-center gap-2 text-neutral-600">
            <Building2 className="size-4 text-neutral-400" strokeWidth={1.75} />
            Худалдагч
            <Link href={sellerHref(order.seller)} className="font-medium text-neutral-900 hover:underline">
              {order.seller || "Тодорхойгүй"}
            </Link>
          </p>
          {order.bidders !== undefined && <Term icon={Users} k="Худалдан авагч оролцсон" v={String(order.bidders)} />}
          <Term icon={Package} k="Лот" v={`${trade.lots.length} × ${fmtT(trade.lots[0]?.quantityT ?? 6400, 0)} т`} />
          <Term icon={Weight} k="Нийт" v={`${fmtT(order.tonnes, 0)} т`} />
        </div>
      </header>

      <section className="rounded-2xl bg-white p-6">
        <h2 className="text-base font-semibold">
          Чанарын нөхцөл{!demo && <span className="ml-2 text-sm font-normal text-neutral-500">МХБ-ийн зарласнаар</span>}
        </h2>
        <p className="mt-2 leading-relaxed text-neutral-800">{order.specText || "—"}</p>
      </section>

      {border && <BorderCard c={border} />}

      {!demo && (
        <p className="flex items-start gap-3 rounded-2xl bg-white px-6 py-4 text-neutral-700">
          <span className="mt-1.5 size-2.5 shrink-0 rounded-full bg-neutral-300" />
          <span>
            Бодит арилжаа. Лот бүрийн терминал, лаборатори, гааль, худалдан авагчийн баримт пилотод энд шууд ирнэ. Одоогоор 0 баримт.
            <Link href={`/market/${DEMO_CODE}`} className="mt-1 block w-fit font-medium text-neutral-900 underline underline-offset-4">
              Баримт ирэхэд юу болохыг демо арилжаагаас харна уу.
            </Link>
          </span>
        </p>
      )}

      <section className="rounded-2xl bg-white p-2">
        <div className="flex items-baseline justify-between px-4 pt-3 pb-2">
          <h2 className="text-base font-semibold">Лотууд</h2>
          <span className="text-sm text-neutral-500 tabular-nums">
            Баримт {docs.received} / {docs.expected}
          </span>
        </div>
        <div className={`${COLS} px-4 pt-1 pb-1 text-xs text-neutral-500`}>
          <span>Лот</span>
          <span>Төлөв</span>
          <span>Баримт</span>
          <span className="text-right">Тоо хэмжээ</span>
          <span />
        </div>
        <ul>
          {trade.lots.map((l) => (
            <li key={l.id} className={cn(COLS, "group relative rounded-xl px-4 py-3", l.summary && "hover:bg-neutral-50")}>
              {l.summary ? (
                <Link href={`/lots/${l.id}`} className="text-[15px] font-semibold text-neutral-900 after:absolute after:inset-0">
                  {l.id}
                </Link>
              ) : (
                <span className="font-mono text-[13px] text-neutral-700">{l.id}</span>
              )}
              {l.summary ? <StatusBadge status={l.summary.status} /> : <span className="text-neutral-500">Баримт хүлээгдэж байна</span>}
              <div className="flex items-center gap-3">
                <Segments filled={l.docsReceived} total={SLOTS.length} />
                <span className="text-xs tabular-nums">
                  <span className={l.docsReceived > 0 ? "font-semibold text-neutral-900" : "text-neutral-400"}>{l.docsReceived}</span>
                  <span className="text-neutral-400"> / {SLOTS.length}</span>
                </span>
              </div>
              <p className="text-right whitespace-nowrap text-neutral-700 tabular-nums">{fmtT(l.quantityT, 0)} т</p>
              {l.summary ? <ChevronRight className="size-4 text-neutral-300 group-hover:text-neutral-500" /> : <span />}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

const COLS = "grid grid-cols-[minmax(0,1.2fr)_minmax(0,1.2fr)_150px_130px_16px] items-center gap-x-6";

function Term({ icon: Icon, k, v }: { icon: LucideIcon; k: string; v: string }) {
  return (
    <p className="flex items-center gap-2 text-neutral-600">
      <Icon className="size-4 text-neutral-400" strokeWidth={1.75} />
      {k} <span className="font-medium text-neutral-900 tabular-nums">{v}</span>
    </p>
  );
}
