import Link from "next/link";
import { ChevronRight, Search } from "lucide-react";
import type { Metadata } from "next";
import { StatusBadge } from "@/components/app/status-badge";
import { daysSince, fmtDate, fmtT, fmtUsd } from "@/lib/format";
import { SLOTS, type LotStatus, type LotSummary } from "@/lib/domain/types";
import { recentComexLots } from "@/lib/comex/client";
import { tradeFromComex } from "@/lib/comex/orders";
import { service } from "@/lib/service";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Лотууд" };
export const dynamic = "force-dynamic";

type Tab = "all" | "attention" | "awaiting" | "decided";
const TABS: { key: Tab; label: string; match: (s: LotStatus) => boolean }[] = [
  { key: "attention", label: "Шийдвэр хүлээж буй", match: (s) => s === "mismatch" || s === "ready" },
  { key: "awaiting", label: "Баримт дутуу", match: (s) => s === "awaiting_docs" },
  { key: "decided", label: "Шийдвэрлэсэн", match: (s) => s === "released" || s === "held" || s === "retest" },
  { key: "all", label: "Бүгд", match: () => true },
];

/** Days since loading before a lot without a decision counts as overdue (rule: report by the 10th). */
const SLA_DAYS = 5;

export default async function InboxPage({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string }> }) {
  const sp = await searchParams;
  const tab: Tab = TABS.find((t) => t.key === sp.tab)?.key ?? "attention";
  const q = (sp.q ?? "").trim().toLowerCase();
  const all = service().listLots();
  const now = new Date();

  const counts = Object.fromEntries(TABS.map((t) => [t.key, all.filter((l) => t.match(l.status)).length])) as Record<Tab, number>;
  const rows = all
    .filter((l) => TABS.find((t) => t.key === tab)!.match(l.status))
    .filter((l) => !q || l.lotId.toLowerCase().includes(q) || l.contractNo.toLowerCase().includes(q))
    .sort((a, b) => priority(a) - priority(b) || (a.loadedAt ?? "").localeCompare(b.loadedAt ?? ""));

  const mismatches = all.filter((l) => l.status === "mismatch").length;
  const overdue = all.filter((l) => !l.decidedAt && (daysSince(l.loadedAt, now) ?? 0) > SLA_DAYS).length;
  const feed = await recentComexLots(10);
  const marketLots = feed.lots.reduce((s, o) => s + tradeFromComex(o).lots.length, 0);
  const tonnesHeld = all.filter((l) => l.status === "held" || l.status === "mismatch").reduce((s, l) => s + l.quantityT, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Лотууд</h1>
          <p className="mt-1 text-sm text-neutral-500">Ачилт хийгдсэн лот бүрийн 4 баримтыг тулгаж, гэрээ дүгнэх шийдвэр гаргана.</p>
        </div>
      </div>

      {marketLots > 0 && (
        <Link href="/market" className="flex items-center justify-between gap-3 rounded-lg border border-neutral-200 bg-white px-4 py-3 text-sm hover:bg-neutral-50">
          <span className="text-neutral-700">
            МХБ-ийн сүүлийн {feed.days.length} арилжааны өдөр: <span className="font-medium text-neutral-900 tabular-nums">{feed.lots.length} арилжаа, {marketLots} лот</span> баримт хүлээж байна.
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 font-medium text-neutral-900">
            Арилжааны бүртгэл <ChevronRight className="size-4" />
          </span>
        </Link>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Шийдвэр хүлээж буй" value={counts.attention} hint="Баримт бүрэн эсвэл зөрүү илэрсэн" />
        <Kpi label="Зөрүүтэй" value={mismatches} hint="Хүлцлээс давсан жин, чанар" tone={mismatches ? "red" : undefined} />
        <Kpi label="Хугацаа хэтэрсэн" value={overdue} hint={`Ачилтаас ${SLA_DAYS}+ хоног, шийдвэргүй`} tone={overdue ? "amber" : undefined} />
        <Kpi label="Эрсдэлтэй тонн" value={fmtT(tonnesHeld, 0)} hint="Зөрүүтэй + саатуулсан лот" />
      </div>

      <div className="rounded-lg border border-neutral-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 px-3 py-2">
          <nav className="flex min-w-0 gap-1 overflow-x-auto" aria-label="Шүүлтүүр">
            {TABS.map((t) => (
              <Link
                key={t.key}
                href={{ pathname: "/", query: { tab: t.key, ...(q ? { q } : {}) } }}
                className={cn(
                  "flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm whitespace-nowrap text-neutral-600 hover:bg-neutral-100",
                  tab === t.key && "bg-neutral-100 font-medium text-neutral-900",
                )}
              >
                {t.label}
                <span className="text-xs text-neutral-400 tabular-nums">{counts[t.key]}</span>
              </Link>
            ))}
          </nav>
          <form className="relative w-full sm:w-auto" action="/">
            <input type="hidden" name="tab" value={tab} />
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-neutral-400" />
            <input
              name="q"
              defaultValue={sp.q}
              placeholder="Лот, гэрээний дугаар"
              className="h-8 w-full rounded-md sm:w-56 border border-neutral-200 bg-white pr-2 pl-8 text-sm outline-none focus:border-neutral-400"
            />
          </form>
        </div>

        {rows.length === 0 ? (
          <Empty tab={tab} q={q} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-neutral-200 text-left text-xs text-neutral-500">
                  <th className="px-4 py-2 font-medium">Лот</th>
                  <th className="px-4 py-2 font-medium">Төлөв</th>
                  <th className="hidden px-4 py-2 font-medium sm:table-cell">Баримт</th>
                  <th className="px-4 py-2 text-right font-medium">Тоо хэмжээ</th>
                  <th className="hidden px-4 py-2 text-right font-medium md:table-cell">Үнэ / т</th>
                  <th className="hidden px-4 py-2 font-medium md:table-cell">Ачилт</th>
                  <th className="px-4 py-2 text-right font-medium">Хоног</th>
                  <th className="w-8" />
                </tr>
              </thead>
              <tbody>
                {rows.map((l) => (
                  <Row key={l.lotId} lot={l} now={now} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function priority(l: LotSummary) {
  return { mismatch: 0, ready: 1, awaiting_docs: 2, retest: 3, held: 4, released: 5 }[l.status];
}

function Row({ lot, now }: { lot: LotSummary; now: Date }) {
  const age = lot.decidedAt ? undefined : daysSince(lot.loadedAt, now);
  return (
    <tr className="group relative border-b border-neutral-100 last:border-0 hover:bg-neutral-50">
      <td className="px-4 py-3">
        <Link href={`/lots/${lot.lotId}`} className="font-medium text-neutral-900 after:absolute after:inset-0">
          {lot.lotId}
        </Link>
        <p className="text-xs text-neutral-500">{lot.seller}</p>
      </td>
      <td className="px-4 py-3">
        <StatusBadge status={lot.status} />
        {lot.findings > 0 && !lot.decidedAt && <p className="mt-1 text-xs text-neutral-500">{lot.findings} асуудал</p>}
      </td>
      <td className="hidden px-4 py-3 sm:table-cell">
        <DocMeter n={lot.docsReceived} />
      </td>
      <td className="px-4 py-3 text-right tabular-nums">{fmtT(lot.quantityT, 0)} т</td>
      <td className="hidden px-4 py-3 text-right tabular-nums md:table-cell">{fmtUsd(lot.pricePerT)}</td>
      <td className="hidden px-4 py-3 text-neutral-600 tabular-nums md:table-cell">{fmtDate(lot.loadedAt)}</td>
      <td className={cn("px-4 py-3 text-right tabular-nums", age !== undefined && age > SLA_DAYS ? "font-medium text-amber-700" : "text-neutral-500")}>
        {age ?? "—"}
      </td>
      <td className="pr-3 text-neutral-300 group-hover:text-neutral-500">
        <ChevronRight className="size-4" />
      </td>
    </tr>
  );
}

function DocMeter({ n }: { n: number }) {
  return (
    <div className="flex items-center gap-2">
      <div className="flex gap-0.5">
        {SLOTS.map((s, i) => (
          <span key={s} className={cn("h-1.5 w-3 rounded-sm", i < n ? "bg-neutral-800" : "bg-neutral-200")} />
        ))}
      </div>
      <span className="text-xs text-neutral-500 tabular-nums">{n}/4</span>
    </div>
  );
}

function Kpi({ label, value, hint, tone }: { label: string; value: number | string; hint: string; tone?: "red" | "amber" }) {
  return (
    <div className="min-w-0 rounded-lg border border-neutral-200 bg-white p-4">
      <p className="text-xs text-neutral-500">{label}</p>
      <p className={cn("mt-1 text-2xl font-semibold tracking-tight tabular-nums", tone === "red" && "text-red-600", tone === "amber" && "text-amber-700")}>{value}</p>
      <p className="mt-1 text-xs text-neutral-400">{hint}</p>
    </div>
  );
}

function Empty({ tab, q }: { tab: Tab; q: string }) {
  return (
    <div className="px-6 py-14 text-center">
      <p className="text-sm font-medium text-neutral-900">{q ? `«${q}» олдсонгүй` : tab === "attention" ? "Шийдвэр хүлээж буй лот алга" : "Энэ ангилалд лот алга"}</p>
      <p className="mt-1 text-sm text-neutral-500">
        {q ? "Лотын дугаар эсвэл гэрээний дугаараар хайна уу." : "Шинэ баримт ирэхэд лот энд автоматаар гарч ирнэ."}
      </p>
      {(q || tab !== "all") && (
        <Link href="/?tab=all" className="mt-4 inline-block text-sm font-medium text-neutral-900 underline underline-offset-4">
          Бүх лотыг харах
        </Link>
      )}
    </div>
  );
}
