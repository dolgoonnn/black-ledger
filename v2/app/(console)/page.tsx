import Link from "next/link";
import { ChevronRight, Search } from "lucide-react";
import type { Metadata } from "next";
import { Kpi, PageHead, Segments, dots } from "@/components/app/dash";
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
  const all = await service().listLots();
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
    <div className="space-y-4">
      <PageHead title="Лотууд" />

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Kpi label="Шийдвэр хүлээж буй" value={counts.attention} hint="Баримт бүрэн эсвэл зөрүү илэрсэн" />
        <Kpi label="Зөрүүтэй" value={mismatches} hint="Хүлцлээс давсан жин, чанар" tone={mismatches ? "stop" : undefined} />
        <Kpi label="Хугацаа хэтэрсэн" value={overdue} hint={`Ачилтаас ${SLA_DAYS}+ хоног, шийдвэргүй`} tone={overdue ? "warn" : undefined} />
        <Kpi label="Эрсдэлтэй тонн" value={`${fmtT(tonnesHeld, 0)} т`} hint="Зөрүүтэй + саатуулсан лот" />
      </div>

      <section className="rounded-2xl bg-white p-2">
        <div className="flex flex-wrap items-center justify-between gap-3 px-2 pt-2 pb-3">
          <nav className="flex min-w-0 gap-1 overflow-x-auto" aria-label="Шүүлтүүр">
            {TABS.map((t) => (
              <Link
                key={t.key}
                href={{ pathname: "/", query: { tab: t.key, ...(q ? { q } : {}) } }}
                className={cn(
                  "flex items-center gap-2 rounded-full px-4 py-2 text-sm whitespace-nowrap text-neutral-600 hover:bg-neutral-50",
                  tab === t.key && "bg-neutral-900 font-medium text-white hover:bg-neutral-900",
                )}
              >
                {t.label}
                <span className={cn("text-xs tabular-nums", tab === t.key ? "text-white/70" : "text-neutral-400")}>{counts[t.key]}</span>
              </Link>
            ))}
          </nav>
          <form className="relative w-full sm:w-auto" action="/">
            <input type="hidden" name="tab" value={tab} />
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-neutral-400" />
            <input
              name="q"
              defaultValue={sp.q}
              placeholder="Лот, гэрээний дугаар"
              className="h-10 w-full rounded-full bg-neutral-50 pr-4 pl-10 text-sm outline-none placeholder:text-neutral-400 focus:bg-neutral-100 sm:w-64"
            />
          </form>
        </div>

        {rows.length === 0 ? (
          <Empty tab={tab} q={q} />
        ) : (
          <>
            <div className={`${COLS} px-4 pt-2 pb-1 text-xs text-neutral-500`}>
              <span>Лот</span>
              <span>Төлөв</span>
              <span>Баримт</span>
              <span className="text-right">Тоо хэмжээ</span>
              <span className="text-right">Үнэ / т</span>
              <span>Ачилт</span>
              <span className="text-right">Хоног</span>
              <span />
            </div>
            <ul>
              {rows.map((l) => (
                <Row key={l.lotId} lot={l} now={now} />
              ))}
            </ul>
          </>
        )}
      </section>

      {marketLots > 0 && (
        <Link href="/market" className="group flex items-center justify-between gap-3 rounded-2xl bg-white px-6 py-4 text-sm hover:bg-neutral-50">
          <span className="text-neutral-600">
            МХБ-ийн сүүлийн {feed.days.length} арилжааны өдөр: <span className="font-medium text-neutral-900 tabular-nums">{feed.lots.length} арилжаа, {marketLots} лот</span> баримт хүлээж байна.
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 font-medium text-neutral-900">
            Арилжааны бүртгэл <ChevronRight className="size-4 text-neutral-400 group-hover:text-neutral-700" />
          </span>
        </Link>
      )}
    </div>
  );
}

const COLS = "grid grid-cols-[minmax(0,1.4fr)_minmax(0,1.2fr)_130px_110px_100px_110px_70px_16px] items-center gap-x-6";

function priority(l: LotSummary) {
  return { mismatch: 0, ready: 1, awaiting_docs: 2, retest: 3, held: 4, released: 5 }[l.status];
}

function Row({ lot, now }: { lot: LotSummary; now: Date }) {
  const age = lot.decidedAt ? undefined : daysSince(lot.loadedAt, now);
  const late = age !== undefined && age > SLA_DAYS;
  return (
    <li className={`${COLS} group relative rounded-xl px-4 py-3.5 text-sm hover:bg-neutral-50`}>
      <div className="min-w-0">
        <Link href={`/lots/${lot.lotId}`} className="text-[15px] font-semibold text-neutral-900 after:absolute after:inset-0">
          {lot.lotId}
        </Link>
        <p className="mt-0.5 text-[13px] text-neutral-500">{lot.seller}</p>
      </div>
      <div className="min-w-0">
        <StatusBadge status={lot.status} />
        {lot.findings > 0 && !lot.decidedAt && <p className="mt-0.5 pl-4 text-xs text-neutral-500">{lot.findings} асуудал</p>}
      </div>
      <div className="flex items-center gap-3">
        <Segments filled={lot.docsReceived} total={SLOTS.length} />
        <span className="text-xs tabular-nums">
          <span className={lot.docsReceived > 0 ? "font-semibold text-neutral-900" : "text-neutral-400"}>{lot.docsReceived}</span>
          <span className="text-neutral-400"> / {SLOTS.length}</span>
        </span>
      </div>
      <p className="text-right whitespace-nowrap text-neutral-700 tabular-nums">{fmtT(lot.quantityT, 0)} т</p>
      <p className="text-right text-[15px] font-semibold whitespace-nowrap tabular-nums">{fmtUsd(lot.pricePerT)}</p>
      <p className="whitespace-nowrap text-neutral-600 tabular-nums">{dots(fmtDate(lot.loadedAt))}</p>
      <p className={cn("flex items-center justify-end gap-2 tabular-nums", late ? "font-semibold text-neutral-900" : "text-neutral-500")}>
        {late && <span className="size-2 rounded-full bg-amber-500" />}
        {age ?? "—"}
      </p>
      <ChevronRight className="size-4 text-neutral-300 group-hover:text-neutral-500" />
    </li>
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

