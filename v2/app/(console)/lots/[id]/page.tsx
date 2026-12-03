import { AlertTriangle, ArrowLeft, CircleAlert, ExternalLink, Info, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Copy } from "@/components/app/copy";
import { Qr, absoluteUrl } from "@/components/app/qr";
import { DecisionPanel } from "@/components/app/decision-panel";
import { DocumentSlot } from "@/components/app/document-slot";
import { StatusBadge } from "@/components/app/status-badge";
import { ACTION_PAST, QUALITY_LABEL, SLOT_SHORT } from "@/lib/domain/labels";
import { SLOTS, type AuditEvent, type Finding, type LotView } from "@/lib/domain/types";
import { fmtDate, fmtDateTime, fmtPct, fmtT, fmtUsd, shortHash } from "@/lib/format";
import { isAppError, service } from "@/lib/service";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

function load(id: string): LotView {
  try {
    return service().getLot(decodeURIComponent(id));
  } catch (e) {
    if (isAppError(e) && e.code === "NOT_FOUND") notFound();
    throw e;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  return { title: decodeURIComponent((await params).id) };
}

export default async function LotPage({ params }: { params: Promise<{ id: string }> }) {
  const lot = load((await params).id);
  const { terms, reconciliation: r, decision } = lot;
  const locked = Boolean(decision);

  return (
    <div className="space-y-6">
      <div>
        <nav className="flex items-center gap-1.5 text-sm text-neutral-500">
          <Link href="/market" className="inline-flex items-center gap-1 hover:text-neutral-900">
            <ArrowLeft className="size-3.5" /> Арилжааны бүртгэл
          </Link>
          <span>/</span>
          <Link href="/market/DEMO" className="hover:text-neutral-900">
            Демо арилжаа
          </Link>
        </nav>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-xl font-semibold tracking-tight">{terms.lotId}</h1>
          <StatusBadge status={lot.status} />
        </div>
        <p className="mt-1 text-sm text-neutral-500">
          {terms.contractNo} · {terms.seller} → {terms.buyer} · {fmtT(terms.quantityT, 0)} т × {fmtUsd(terms.pricePerT)}
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          <Section title="Баримтууд" aside={`${r.docsReceived}/4 ирсэн`}>
            <div className="grid gap-3 sm:grid-cols-2">
              {SLOTS.map((s) => (
                <DocumentSlot key={s} lotId={terms.lotId} slot={s} doc={lot.docs[s]} locked={locked} />
              ))}
            </div>
          </Section>

          <Section title="Тулгалт" aside={`Хүлцэл ±${(terms.toleranceBps / 100).toFixed(2)}% · гэрээний нөхцөл`}>
            <Findings findings={r.findings} />
            <div className="overflow-x-auto rounded-lg border border-neutral-200 bg-white">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-neutral-200 text-left text-xs text-neutral-500">
                    <th className="px-4 py-2 font-medium">Жин</th>
                    <th className="px-4 py-2 text-right font-medium">Тонн</th>
                    <th className="px-4 py-2 text-right font-medium">Терминалаас</th>
                    <th className="px-4 py-2 text-right font-medium">%</th>
                    <th className="px-4 py-2 font-medium">Дүгнэлт</th>
                  </tr>
                </thead>
                <tbody>
                  {r.weights.map((w) => (
                    <tr key={w.slot} className="border-b border-neutral-100 last:border-0">
                      <td className="px-4 py-2.5">
                        {SLOT_SHORT[w.slot]}
                        {w.reference && <span className="ml-2 text-xs text-neutral-400">суурь</span>}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{fmtT(w.weightT, 2)}</td>
                      <td className={cn("px-4 py-2.5 text-right tabular-nums", w.within === false && "font-medium text-red-700")}>
                        {w.deltaT === undefined ? "—" : `${w.deltaT > 0 ? "+" : ""}${fmtT(w.deltaT, 2)}`}
                      </td>
                      <td className={cn("px-4 py-2.5 text-right tabular-nums", w.within === false && "font-medium text-red-700")}>{fmtPct(w.deltaBps)}</td>
                      <td className="px-4 py-2.5 text-xs">
                        {w.reference ? (
                          <span className="text-neutral-400">—</span>
                        ) : w.within === undefined ? (
                          <span className="text-neutral-400">Хүлээгдэж буй</span>
                        ) : w.within ? (
                          <span className="text-neutral-700">Хүлцэлд багтсан</span>
                        ) : (
                          <span className="font-medium text-red-700">Хүлцлээс давсан</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {r.quality.length > 0 && (
              <div className="overflow-x-auto rounded-lg border border-neutral-200 bg-white">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-neutral-200 text-left text-xs text-neutral-500">
                      <th className="px-4 py-2 font-medium">Чанар (MNS 6457)</th>
                      <th className="px-4 py-2 text-right font-medium">Үр дүн</th>
                      <th className="px-4 py-2 text-right font-medium">Шаардлага</th>
                      <th className="px-4 py-2 font-medium">Дүгнэлт</th>
                    </tr>
                  </thead>
                  <tbody>
                    {r.quality.map((q) => {
                      const l = QUALITY_LABEL[q.key];
                      return (
                        <tr key={q.key} className="border-b border-neutral-100 last:border-0">
                          <td className="px-4 py-2.5">{l.name}</td>
                          <td className={cn("px-4 py-2.5 text-right tabular-nums", !q.ok && "font-medium text-amber-800")}>
                            {q.value.toLocaleString("en-US")} {l.unit}
                          </td>
                          <td className="px-4 py-2.5 text-right text-neutral-500 tabular-nums">
                            {q.kind === "max" ? "≤" : "≥"} {q.limit.toLocaleString("en-US")} {l.unit}
                          </td>
                          <td className="px-4 py-2.5 text-xs">{q.ok ? "Хангасан" : <span className="font-medium text-amber-800">Хангаагүй</span>}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Section>
        </div>

        <aside className="space-y-6">
          {decision ? <SealedReceipt lot={lot} publicUrl={await absoluteUrl(`/r/${decision.recordHash}`)} /> : <DecisionPanel lotId={terms.lotId} recommendation={r.recommendation} docs={r.docsReceived} />}

          <div className="rounded-lg border border-neutral-200 bg-white p-4">
            <p className="text-sm font-medium">Гэрээний нөхцөл</p>
            <p className="mt-0.5 text-xs text-neutral-500">Арилжааны үед тогтсон (журам 3.1). Зөвхөн бүртгэлтэй нэмэлт өөрчлөлтөөр өөрчлөгдөнө (3.5).</p>
            <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
              <Term k="Бүтээгдэхүүн" v={terms.product} />
              <Term k="Хэлцэл" v={fmtDate(terms.tradedAt)} />
              <Term k="Ачилт" v={fmtDate(lot.loadedAt)} />
              <Term k="Нийлүүлэх" v={terms.deliveryPoint} />
              <Term k="Жингийн хүлцэл" v={`±${(terms.toleranceBps / 100).toFixed(2)}%`} />
              <Term k="Үнслэг" v={`≤ ${terms.spec.ashMax}%, +${terms.adjustment.ashRejectAbove} хүртэл үнэ тохируулна`} />
              <Term k="Илчлэг" v={`≥ ${terms.spec.calorificMin.toLocaleString("en-US")} ккал/кг`} />
              {lot.royaltyBaseUsd !== undefined && <Term k="АМНАТ суурь" v={`${fmtUsd(lot.royaltyBaseUsd)} · лавлагаа`} />}
            </dl>
          </div>

          <AuditTrail events={lot.events} />
        </aside>
      </div>
    </div>
  );
}

function Section({ title, aside, children }: { title: string; aside?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <div className="flex items-baseline justify-between">
        <h2 className="text-sm font-semibold">{title}</h2>
        {aside && <span className="text-xs text-neutral-500">{aside}</span>}
      </div>
      {children}
    </section>
  );
}

function Term({ k, v }: { k: string; v: string }) {
  return (
    <>
      <dt className="text-neutral-500">{k}</dt>
      <dd className="text-neutral-900">{v}</dd>
    </>
  );
}

function Findings({ findings }: { findings: Finding[] }) {
  const shown = findings.filter((f) => f.code !== "MISSING_DOC");
  const missing = findings.filter((f) => f.code === "MISSING_DOC").length;
  if (shown.length === 0 && missing === 0) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-neutral-200 bg-white px-4 py-3 text-sm text-neutral-700">
        <ShieldCheck className="size-4" /> Бүх баримт хоорондоо болон гэрээтэй тохирч байна.
      </div>
    );
  }
  return (
    <ul className="space-y-2">
      {shown.map((f, i) => (
        <li
          key={i}
          className={cn(
            "flex items-start gap-2 rounded-lg border px-4 py-2.5 text-sm",
            f.severity === "block" && "border-red-200 bg-red-50 text-red-800",
            f.severity === "warn" && "border-amber-200 bg-amber-50 text-amber-900",
            f.severity === "info" && "border-neutral-200 bg-white text-neutral-700",
          )}
        >
          {f.severity === "block" ? (
            <CircleAlert className="mt-0.5 size-4 shrink-0" />
          ) : f.severity === "warn" ? (
            <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          ) : (
            <Info className="mt-0.5 size-4 shrink-0" />
          )}
          {f.message}
        </li>
      ))}
      {missing > 0 && (
        <li className="flex items-start gap-2 rounded-lg border border-neutral-200 bg-white px-4 py-2.5 text-sm text-neutral-600">
          <Info className="mt-0.5 size-4 shrink-0" /> {missing} баримт хүлээгдэж байна.
        </li>
      )}
    </ul>
  );
}

function SealedReceipt({ lot, publicUrl }: { lot: LotView; publicUrl: string }) {
  const d = lot.decision!;
  return (
    <div className="rounded-lg border border-neutral-900 bg-white">
      <div className="flex items-center gap-2 border-b border-neutral-200 px-4 py-3">
        <ShieldCheck className="size-4" />
        <p className="text-sm font-medium">Битүүмжлэгдсэн</p>
        <StatusBadge status={lot.status} className="ml-auto" />
      </div>
      <dl className="space-y-2.5 p-4 text-sm">
        <div>
          <dt className="text-xs text-neutral-500">Шийдвэр</dt>
          <dd>{ACTION_PAST[d.action]}</dd>
          <dd className="text-xs text-neutral-600">{d.reason}</dd>
        </div>
        <div>
          <dt className="text-xs text-neutral-500">Огноо</dt>
          <dd className="tabular-nums">{fmtDateTime(d.decidedAt)}</dd>
        </div>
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
      <div className="border-t border-neutral-200 p-4">
        <div className="mb-3 flex items-center gap-3">
          <Qr value={publicUrl} size={96} />
          <p className="text-[11px] leading-relaxed text-neutral-500">Энэ кодыг актад хэвлэвэл утсаар уншуулж нийтийн бүртгэлийг шууд нээнэ.</p>
        </div>
        <Link href={publicUrl} className="flex h-9 w-full items-center justify-center gap-1.5 rounded-md border border-neutral-200 text-sm font-medium hover:bg-neutral-50">
          Нийтийн хуудас <ExternalLink className="size-3.5" />
        </Link>
      </div>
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
    <div className="rounded-lg border border-neutral-200 bg-white p-4">
      <p className="text-sm font-medium">Үйлдлийн түүх</p>
      <ol className="mt-3 space-y-3">
        {sorted.map((e, i) => (
          <li key={i} className="relative pl-4 text-xs">
            <span className={cn("absolute top-1.5 left-0 size-1.5 rounded-full", KIND_DOT[e.kind])} />
            <p className="text-neutral-900">{e.text}</p>
            <p className="text-neutral-500">
              {fmtDateTime(e.at)} · {e.actor.split(" · ")[0]}
              {e.ref && <span className="ml-1 font-mono">{shortHash(e.ref, 4)}</span>}
            </p>
          </li>
        ))}
      </ol>
    </div>
  );
}
