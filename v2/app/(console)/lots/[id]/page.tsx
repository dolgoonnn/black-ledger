import { ArrowLeft, CalendarDays, ChevronDown, ExternalLink, Landmark, MapPin, Scale, ShieldCheck, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Copy } from "@/components/app/copy";
import { Qr, absoluteUrl } from "@/components/app/qr";
import { DecisionPanel } from "@/components/app/decision-panel";
import { DOC_COLS, dots } from "@/components/app/dash";
import { DocumentSlot } from "@/components/app/document-slot";
import { StatusBadge } from "@/components/app/status-badge";
import { StopWash } from "@/components/app/stop-wash";
import { ACTION_PAST, QUALITY_LABEL } from "@/lib/domain/labels";
import { SLOTS, type AuditEvent, type Finding, type LotView } from "@/lib/domain/types";
import { fmtDate, fmtDateTime, fmtT, fmtUsd, shortHash } from "@/lib/format";
import { isAppError, service } from "@/lib/service";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

async function load(id: string): Promise<LotView> {
  try {
    return await service().getLot(decodeURIComponent(id));
  } catch (e) {
    if (isAppError(e) && e.code === "NOT_FOUND") notFound();
    throw e;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  return { title: decodeURIComponent((await params).id) };
}

export default async function LotPage({ params }: { params: Promise<{ id: string }> }) {
  const lot = await load((await params).id);
  const { terms, reconciliation: r, decision } = lot;
  const locked = Boolean(decision);

  const qOk = r.quality.filter((q) => q.ok).length;
  const weightOf = (slot: string) => r.weights.find((w) => w.slot === slot);

  return (
    <div className="space-y-4 text-sm">
      <StopWash status={lot.status} />

      <nav className="flex items-center gap-1.5 text-xs text-neutral-500">
        <Link href="/market" className="inline-flex items-center gap-1 hover:text-neutral-900">
          <ArrowLeft className="size-3.5" /> Арилжааны бүртгэл
        </Link>
        <span>/</span>
        <Link href="/market/DEMO" className="hover:text-neutral-900">
          Демо арилжаа
        </Link>
      </nav>

      <header className="rounded-2xl bg-white p-2">
        <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 px-4 pt-3 pb-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-4">
              <h1 className="text-2xl font-semibold tracking-tight">{terms.lotId}</h1>
              <StatusBadge status={lot.status} />
            </div>
            <p className="mt-1.5 text-neutral-500">
              {terms.product} · {terms.seller} → {terms.buyer}
            </p>
          </div>
          <p className="text-right whitespace-nowrap tabular-nums">
            <span className="text-2xl font-semibold tracking-tight">{fmtT(terms.quantityT, 0)} т</span>
            <span className="ml-2 text-base text-neutral-500">× {fmtUsd(terms.pricePerT)}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-10 gap-y-2 rounded-xl bg-neutral-50 px-4 py-3">
          <Term icon={CalendarDays} k="Ачилт" v={dots(fmtDate(lot.loadedAt))} />
          <Term icon={MapPin} k="Нийлүүлэх" v={terms.deliveryPoint} />
          <Term icon={Scale} k="Жингийн хүлцэл" v={`±${(terms.toleranceBps / 100).toFixed(2)}%`} />
          {lot.royaltyBaseUsd !== undefined && <Term icon={Landmark} k="АМНАТ суурь" v={`${fmtUsd(lot.royaltyBaseUsd)} · лавлагаа`} />}
        </div>
      </header>

      <div className="space-y-4">
        <div className="min-w-0 space-y-4">
          <Findings findings={r.findings} />

          <section className="rounded-2xl bg-white p-2">
            <div className="flex items-baseline justify-between px-4 pt-3 pb-2">
              <h2 className="text-base font-semibold">Баримтууд</h2>
              <span className="text-sm text-neutral-500 tabular-nums">{r.docsReceived} / 4 ирсэн</span>
            </div>
            <div className={`${DOC_COLS} px-4 pt-1 pb-1 text-xs text-neutral-500`}>
              <span>Баримт</span>
              <span>Гаргагч</span>
              <span className="text-right">Жин</span>
              <span className="text-right">Зөрүү</span>
              <span className="text-right">Хээ</span>
            </div>
            <ul className="space-y-1">
              {SLOTS.map((s) => (
                <DocumentSlot key={s} lotId={terms.lotId} slot={s} doc={lot.docs[s]} locked={locked} weight={weightOf(s)} />
              ))}
            </ul>
          </section>

          {r.quality.length > 0 && (
            <details className="group rounded-2xl bg-white p-2" open={qOk < r.quality.length}>
              <summary className="flex cursor-pointer list-none items-center gap-2.5 px-4 py-3">
                <h2 className="text-base font-semibold">Чанар (MNS 6457)</h2>
                <span className="flex items-center gap-2 text-sm text-neutral-500 tabular-nums">
                  {qOk < r.quality.length && <span className="size-2 rounded-full bg-amber-500" />}
                  {qOk} / {r.quality.length} хангасан
                </span>
                <ChevronDown className="ml-auto size-4 -rotate-90 text-neutral-400 transition-transform group-open:rotate-0" />
              </summary>
              <ul className="space-y-1 pb-1">
                {r.quality.map((q) => {
                  const l = QUALITY_LABEL[q.key];
                  return (
                    <li key={q.key} className={cn("grid grid-cols-[minmax(0,1fr)_140px_140px_110px] items-center gap-x-5 rounded-xl px-4 py-2.5", !q.ok && "bg-amber-50")}>
                      <span>{l.name}</span>
                      <span className={cn("text-right tabular-nums", !q.ok && "font-semibold")}>
                        {q.value.toLocaleString("en-US")} {l.unit}
                      </span>
                      <span className="text-right text-neutral-500 tabular-nums">
                        {q.kind === "max" ? "≤" : "≥"} {q.limit.toLocaleString("en-US")} {l.unit}
                      </span>
                      <span className={cn("text-right text-xs", q.ok ? "text-neutral-500" : "font-semibold text-neutral-900")}>{q.ok ? "Хангасан" : "Хангаагүй"}</span>
                    </li>
                  );
                })}
              </ul>
            </details>
          )}

          {decision ? (
            <SealedReceipt lot={lot} publicUrl={await absoluteUrl(`/r/${decision.recordHash}`)} />
          ) : (
            <DecisionPanel lotId={terms.lotId} recommendation={r.recommendation} docs={r.docsReceived} />
          )}
        </div>

        <div className="rounded-2xl bg-white p-6">
          <AuditTrail events={lot.events} />
        </div>
      </div>
    </div>
  );
}

function Term({ icon: Icon, k, v }: { icon: LucideIcon; k: string; v: string }) {
  return (
    <p className="flex items-center gap-2 text-neutral-600">
      <Icon className="size-4 text-neutral-400" strokeWidth={1.75} />
      {k} <span className="font-medium text-neutral-900 tabular-nums">{v}</span>
    </p>
  );
}

function Findings({ findings }: { findings: Finding[] }) {
  const shown = findings.filter((f) => f.code !== "MISSING_DOC");
  const missing = findings.filter((f) => f.code === "MISSING_DOC").length;
  const blocks = shown.filter((f) => f.severity === "block");
  const rest = shown.filter((f) => f.severity !== "block");
  if (shown.length === 0 && missing === 0) {
    return (
      <p className="flex items-center gap-3 rounded-2xl bg-white px-6 py-4 text-[15px] font-medium text-neutral-900">
        <span className="size-2.5 shrink-0 rounded-full bg-blue-600" /> Бүх баримт хоорондоо болон гэрээтэй тохирч байна.
      </p>
    );
  }
  if (shown.length === 0) return null;
  return (
    <div className="space-y-2">
      {blocks.length > 0 && (
        <div className="bl-stop-card flex items-start gap-3 rounded-2xl bg-red-600 px-6 py-4 text-white">
          <span className="mt-2 size-2.5 shrink-0 rounded-full bg-white" />
          <ul className="space-y-0.5 text-[15px] font-semibold">
            {blocks.map((f, i) => (
              <li key={i}>{f.message}</li>
            ))}
          </ul>
        </div>
      )}
      {rest.map((f, i) => (
        <p key={i} className="flex items-start gap-3 rounded-2xl bg-white px-6 py-4 text-neutral-800">
          <span className={cn("mt-1.5 size-2.5 shrink-0 rounded-full", f.severity === "warn" ? "bg-amber-500" : "bg-neutral-300")} />
          {f.message}
        </p>
      ))}
    </div>
  );
}

function SealedReceipt({ lot, publicUrl }: { lot: LotView; publicUrl: string }) {
  const d = lot.decision!;
  return (
    <div className="bl-rise flex flex-col gap-6 rounded-2xl bg-white p-6 sm:flex-row sm:items-center">
      <Qr value={publicUrl} size={112} />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 text-xs text-neutral-500">
          <ShieldCheck className="size-4" /> Битүүмжлэгдсэн · <span className="tabular-nums">{dots(fmtDateTime(d.decidedAt))}</span>
        </p>
        <p className="mt-1 text-lg font-semibold tracking-tight">{ACTION_PAST[d.action]}</p>
        <p className="mt-0.5 text-neutral-600">{d.reason}</p>
        <dl className="mt-3 flex flex-wrap gap-x-8 gap-y-2 text-sm">
          <div>
            <dt className="text-xs text-neutral-500">Бүртгэлийн хээ</dt>
            <dd className="flex items-center gap-1 font-mono text-xs">
              {shortHash(d.recordHash, 10)} <Copy value={d.recordHash} />
            </dd>
          </div>
          {d.seal && (
            <div>
              <dt className="text-xs text-neutral-500">Нийтийн бүртгэл</dt>
              <dd className="flex items-center gap-1 font-mono text-xs">
                {d.seal.explorerUrl ? (
                  <a href={d.seal.explorerUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:underline">
                    {shortHash(d.seal.txHash, 8)} <ExternalLink className="size-3" />
                  </a>
                ) : (
                  <>
                    {shortHash(d.seal.txHash, 8)} <span className="font-sans text-neutral-400">(туршилт)</span>
                  </>
                )}
              </dd>
            </div>
          )}
        </dl>
      </div>
      <Link href={publicUrl} className="flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-neutral-900 px-6 text-sm font-medium text-white">
        Нийтийн хуудас <ExternalLink className="size-3.5" />
      </Link>
    </div>
  );
}

const KIND_DOT: Record<AuditEvent["kind"], string> = {
  trade: "bg-neutral-400",
  loading: "bg-neutral-400",
  document: "bg-neutral-700",
  decision: "bg-neutral-900",
  seal: "bg-blue-600",
};

function AuditTrail({ events }: { events: AuditEvent[] }) {
  const sorted = [...events].sort((a, b) => b.at.localeCompare(a.at));
  return (
    <div>
      <h2 className="text-base font-semibold">Үйлдлийн түүх</h2>
      <ol className="mt-4 grid gap-x-10 gap-y-4 md:grid-cols-2 xl:grid-cols-3">
        {sorted.map((e, i) => (
          <li key={i} className="relative pl-5 text-[13px]">
            <span className={cn("absolute top-1.5 left-0 size-2 rounded-full", KIND_DOT[e.kind])} />
            <p className="text-neutral-900">{e.text}</p>
            <p className="mt-0.5 text-xs text-neutral-500">
              {dots(fmtDateTime(e.at))} · {e.actor.split(" · ")[0]}
              {e.ref && <span className="ml-1 font-mono">{shortHash(e.ref, 4)}</span>}
            </p>
          </li>
        ))}
      </ol>
    </div>
  );
}

