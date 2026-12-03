import type { Metadata } from "next";
import { ExternalLink } from "lucide-react";
import { recentComexLots } from "@/lib/comex/client";
import type { ComexLot } from "@/lib/comex/parse";
import { fmtDateTime, fmtT } from "@/lib/format";

export const metadata: Metadata = { title: "Арилжааны бүртгэл" };
export const dynamic = "force-dynamic";

const fmtMoney = (n: number | undefined, currency: string, digits = 1) =>
  n === undefined ? "—" : `${n.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: digits })} ${currency}`;

export default async function MarketPage() {
  const feed = await recentComexLots(10);
  const coal = feed.lots.filter((l) => l.product === "Нүүрс");
  const tonnes = coal.reduce((s, l) => s + (l.tonnes ?? 0), 0);
  const lots64 = coal.reduce((s, l) => s + (l.lots ?? 0), 0);
  const byCurrency = new Map<string, number>();
  for (const l of coal) if (l.totalValue !== undefined) byCurrency.set(l.currency, (byCurrency.get(l.currency) ?? 0) + l.totalValue);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Арилжааны бүртгэл</h1>
        <p className="mt-1 text-sm text-neutral-500">
          МХБ-ийн нийтэд зарласан арилжааны мэдээ, comex.mse.mn-ээс шууд. Үнэ, тоо хэмжээ, чанарын нөхцөл ил. Нийлүүлэлтийн баримт энэ жагсаалтад алга.
        </p>
      </div>

      {feed.error ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          comex.mse.mn-ээс уншиж чадсангүй: {feed.error}. Дараа дахин оролдоно уу.
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="Арилжааны өдөр" value={feed.days.length} hint={feed.days.length ? `${feed.days.at(-1)} – ${feed.days[0]}` : "—"} />
          <Stat label="Нүүрсний захиалга" value={coal.length} hint={`${lots64} багц × 6,400 т`} />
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

      {feed.failedDays.length > 0 && (
        <p className="text-xs text-amber-700">Дараах өдрийн мэдээ уншигдсангүй: {feed.failedDays.join(", ")}</p>
      )}

      <div className="overflow-x-auto rounded-lg border border-neutral-200 bg-white">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-neutral-200 text-left text-xs text-neutral-500">
              <th className="px-4 py-2 font-medium">Бүтээгдэхүүний код</th>
              <th className="hidden px-4 py-2 font-medium md:table-cell">Ангилал</th>
              <th className="px-4 py-2 text-right font-medium">Тоо хэмжээ</th>
              <th className="px-4 py-2 text-right font-medium">Үнэ / т</th>
              <th className="hidden px-4 py-2 font-medium lg:table-cell">Чанарын нөхцөл</th>
              <th className="px-4 py-2 font-medium">Нийлүүлэлт</th>
            </tr>
          </thead>
          <tbody>
            {feed.lots.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-6 py-12 text-center text-sm text-neutral-500">
                  Арилжааны мэдээ олдсонгүй.
                </td>
              </tr>
            ) : (
              feed.lots.map((l) => <Row key={`${l.code}-${l.orderNo}`} lot={l} />)
            )}
          </tbody>
        </table>
      </div>

      <p className="text-xs text-neutral-400">
        Эх сурвалж: МХБ, Уул уурхайн бүтээгдэхүүний арилжааны мэдээ · 15 минут тутам шинэчилнэ · Сүүлд уншсан {fmtDateTime(feed.fetchedAt)}
      </p>
    </div>
  );
}

function Row({ lot }: { lot: ComexLot }) {
  return (
    <tr className="border-b border-neutral-100 align-top last:border-0">
      <td className="px-4 py-3">
        <a href={lot.sourceUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-mono text-[13px] font-medium text-neutral-900 hover:underline">
          {lot.code}
          <ExternalLink className="size-3 text-neutral-400" />
        </a>
        <p className="text-xs text-neutral-500">
          {lot.tradeDate} · {lot.contractType} · №{lot.orderNo}
        </p>
      </td>
      <td className="hidden px-4 py-3 text-neutral-700 md:table-cell">
        {lot.category || lot.product}
        <p className="text-xs text-neutral-500">{lot.productType}</p>
      </td>
      <td className="px-4 py-3 text-right whitespace-nowrap tabular-nums">
        {fmtT(lot.tonnes, 0)} т<p className="text-xs text-neutral-500">{lot.lots ?? "—"} багц</p>
      </td>
      <td className="px-4 py-3 text-right whitespace-nowrap tabular-nums">
        {fmtMoney(lot.price, lot.currency)}
        {lot.floorPrice !== undefined && <p className="text-xs text-neutral-500">доод {fmtMoney(lot.floorPrice, lot.currency)}</p>}
      </td>
      <td className="hidden max-w-sm px-4 py-3 text-xs text-neutral-600 lg:table-cell">{lot.specText || "—"}</td>
      <td className="px-4 py-3 text-xs whitespace-nowrap text-neutral-500">
        <span className="inline-flex items-center gap-1.5">
          <span className="flex gap-0.5">
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className="h-1.5 w-3 rounded-sm bg-neutral-200" />
            ))}
          </span>
          0/4 баримт
        </span>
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
