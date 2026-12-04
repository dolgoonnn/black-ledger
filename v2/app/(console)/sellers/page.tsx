import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, FileCheck, Package, Weight, type LucideIcon } from "lucide-react";
import { PageHead, Segments, dots } from "@/components/app/dash";
import { sellerHref } from "@/components/app/signal-chips";
import { isCoal, priceBook, sellerStats } from "@/lib/comex/analytics";
import { allTrades } from "@/lib/comex/history";
import { fmtT } from "@/lib/format";
import { service } from "@/lib/service";

export const metadata: Metadata = { title: "Нийлүүлэгчид" };
export const dynamic = "force-dynamic";

export default async function SellersPage() {
  const coal = (await allTrades()).trades.filter(isCoal);
  const rows = sellerStats(coal, priceBook(coal));
  const total = rows.reduce((s, r) => s + r.tonnes, 0);
  const demo = await service().listLots();
  const first = coal.at(-1)?.tradeDate;
  const last = coal[0]?.tradeDate;
  const demoDocs = demo.reduce((s, l) => s + l.docsReceived, 0);

  return (
    <div className="space-y-4">
      <PageHead title="Нийлүүлэгчид" aside={first && last ? `${dots(first)} – ${dots(last)}` : undefined} />

      {demo.length > 0 && (
        <Link href={sellerHref(demo[0].seller)} className="group block rounded-2xl bg-white p-2 hover:bg-neutral-50">
          <div className="flex items-center justify-between gap-8 px-4 pt-3 pb-4">
            <div className="min-w-0">
              <p className="text-lg font-semibold">{demo[0].seller}</p>
              <p className="mt-0.5 text-sm text-neutral-500">Демо</p>
            </div>
            <div className="flex items-center gap-3">
              <span className="mr-1 text-sm text-neutral-500">Баримт</span>
              <Segments filled={demoDocs} total={demo.length * 4} />
              <span className="text-[15px] tabular-nums">
                <b className="font-semibold">{demoDocs}</b>
                <span className="text-neutral-400"> / {demo.length * 4}</span>
              </span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-10 gap-y-2 rounded-xl bg-neutral-50 px-4 py-3 text-sm group-hover:bg-neutral-100">
            <Inline icon={Package} label="Лот" value={demo.length} />
            <Inline icon={Weight} label="Тонн" value={`${fmtT(demo.reduce((s, l) => s + l.quantityT, 0), 0)} т`} />
            <Inline icon={FileCheck} label="Гэрээ дүгнэсэн" value={demo.filter((l) => l.status === "released").length} />
            <span className="ml-auto flex items-center gap-1 font-medium">
              Профайл <ChevronRight className="size-4 text-neutral-400 group-hover:text-neutral-700" />
            </span>
          </div>
        </Link>
      )}

      <div className="grid gap-4 xl:grid-cols-2">
        {rows.map((s) => {
          const share = total ? s.tonnes / total : 0;
          return (
            <Link key={s.seller} href={sellerHref(s.seller)} className="group flex flex-col rounded-2xl bg-white p-6 hover:bg-neutral-50">
              <div className="flex items-start justify-between gap-6">
                <div className="min-w-0">
                  <h2 className="text-lg font-semibold">{s.seller}</h2>
                  <p className="mt-1 truncate text-sm text-neutral-500" title={s.categories.join(" · ")}>
                    {s.categories[0]}
                    {s.categories.length > 1 && <span className="ml-2 text-neutral-400">+{s.categories.length - 1} ангилал</span>}
                  </p>
                </div>
                <ChevronRight className="mt-1 size-4 shrink-0 text-neutral-300 group-hover:text-neutral-600" />
              </div>

              <p className="mt-6 text-xs text-neutral-500">Зах зээлд эзлэх</p>
              <div className="relative mt-2 h-11 overflow-hidden rounded-full bg-neutral-100">
                <div
                  className="h-full rounded-full"
                  style={{ width: `${share * 100}%`, minWidth: share > 0 ? 20 : 0, backgroundColor: "#2050e0" }}
                />
                <span className="absolute inset-y-0 right-5 flex items-center text-lg font-semibold tabular-nums">{Math.round(share * 100)}%</span>
              </div>

              <div className="mt-6 mb-6 grid grid-cols-4 gap-4">
                <Fact label="Арилжаа" value={s.trades} />
                <Fact label="Лот" value={s.lots.toLocaleString("en-US")} />
                <Fact label="Тонн" value={`${fmtT(s.tonnes, 0)} т`} />
                <Fact label="Сүүлд" value={dots(s.last)} />
              </div>

              <div className="mt-auto flex flex-wrap items-center justify-between gap-3 rounded-xl bg-neutral-50 px-4 py-3 text-sm group-hover:bg-neutral-100">
                <p className="text-neutral-600">
                  Нийлүүлэлтийн баримт <span className="ml-2 font-medium text-neutral-900 tabular-nums">0 / {s.lots.toLocaleString("en-US")} лот</span>
                </p>
                {s.flagged > 0 && (
                  <p className="flex items-center gap-2 text-neutral-800">
                    <span className="size-2 rounded-full bg-amber-500" />
                    <span className="tabular-nums">{s.flagged} анхаарах</span>
                  </p>
                )}
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

function Inline({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: React.ReactNode }) {
  return (
    <p className="flex items-center gap-2 text-neutral-600">
      <Icon className="size-4 text-neutral-400" strokeWidth={1.75} />
      {label} <span className="font-medium text-neutral-900 tabular-nums">{value}</span>
    </p>
  );
}

function Fact({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-neutral-500">{label}</p>
      <p className="mt-1.5 flex h-6 items-center text-[15px] font-medium whitespace-nowrap tabular-nums">{value}</p>
    </div>
  );
}
