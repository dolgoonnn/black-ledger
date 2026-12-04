import Link from "next/link";
import { ArrowLeft, CheckCircle2, ChevronRight, ExternalLink, FileText, Gavel, ShieldCheck, Truck } from "lucide-react";
import { Card, Kpi, dots } from "@/components/app/dash";
import { StatusBadge } from "@/components/app/status-badge";
import { DEMO_CODE } from "@/lib/comex/orders";
import { ACTION_PAST, SLOT_SHORT } from "@/lib/domain/labels";
import { SLOTS, type EventKind, type LotView } from "@/lib/domain/types";
import { fmtDateTime, fmtT, shortHash } from "@/lib/format";
import { cn } from "@/lib/utils";

const ICON: Record<EventKind, typeof FileText> = { trade: Gavel, loading: Truck, document: FileText, decision: CheckCircle2, seal: ShieldCheck };

/**
 * One seller's whole trail: what it sold, which document arrived from whom, what was decided and
 * sealed. Real sellers have the "sold" half from MSE; this demo seller shows the full picture.
 */
export function DemoSellerProfile({ name, lots }: { name: string; lots: LotView[] }) {
  const tonnes = lots.reduce((s, l) => s + l.terms.quantityT, 0);
  const docs = lots.reduce((s, l) => s + Object.keys(l.docs).length, 0);
  const sealed = lots.filter((l) => l.decision?.seal);
  const verifiedT = lots.filter((l) => l.status === "released").reduce((s, l) => s + l.terms.quantityT, 0);
  const disputedT = lots.filter((l) => l.status === "held" || l.status === "mismatch").reduce((s, l) => s + l.terms.quantityT, 0);
  const events = lots
    .flatMap((l) => l.events.map((e) => ({ ...e, lotId: l.terms.lotId })))
    .sort((a, b) => b.at.localeCompare(a.at));

  const pendingT = Math.max(0, tonnes - verifiedT - disputedT);
  const share = (n: number) => `${(n / Math.max(1, tonnes)) * 100}%`;

  return (
    <div className="space-y-4 text-sm">
      <nav className="text-xs text-neutral-500">
        <Link href="/sellers" className="inline-flex items-center gap-1 hover:text-neutral-900">
          <ArrowLeft className="size-3.5" /> Нийлүүлэгчид
        </Link>
      </nav>

      <div className="pb-2">
        <div className="flex flex-wrap items-baseline gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">{name}</h1>
          <span className="text-neutral-500">Демо</span>
        </div>
        <p className="mt-1 text-neutral-500">Нэг худалдагчийн бүрэн мөр: юу зарсан → ямар баримт хэнээс ирсэн → юу баталгаажсан. Баримтууд жишээ.</p>
        <Link href={`/market/${DEMO_CODE}`} className="mt-1 block w-fit font-medium text-neutral-900 underline underline-offset-4">
          Демо арилжаа
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <Kpi label="Зарсан" value={`${fmtT(tonnes, 0)} т`} hint={`${lots.length} лот`} />
        <Kpi label="Ирсэн баримт" value={`${docs} / ${lots.length * 4}`} />
        <Kpi label="Баталгаажсан тонн" value={`${fmtT(verifiedT, 0)} т`} />
        <Kpi label="Зөрүүтэй / саатуулсан тонн" value={`${fmtT(disputedT, 0)} т`} tone={disputedT > 0 ? "stop" : undefined} />
      </div>

      <Card>
        <div className="flex h-11 gap-1 overflow-hidden rounded-full">
          {verifiedT > 0 && <div className="rounded-full bg-neutral-900" style={{ width: share(verifiedT) }} />}
          {disputedT > 0 && <div className="rounded-full bg-red-600" style={{ width: share(disputedT) }} />}
          {pendingT > 0 && <div className="rounded-full bg-neutral-100" style={{ width: share(pendingT) }} />}
        </div>
        <ul className="mt-4 flex flex-wrap gap-x-8 gap-y-2 text-neutral-700">
          <Legend color="bg-neutral-900" label="Гэрээ дүгнэсэн" value={`${fmtT(verifiedT, 0)} т`} />
          <Legend color="bg-red-600" label="Зөрүүтэй эсвэл саатуулсан" value={`${fmtT(disputedT, 0)} т`} />
          <Legend color="bg-neutral-300" label="Баримт хүлээгдэж буй" value={`${fmtT(pendingT, 0)} т`} />
          <li className="ml-auto text-neutral-500">
            Битүүмжилсэн шийдвэр: <span className="font-medium text-neutral-900 tabular-nums">{sealed.length}</span>
          </li>
        </ul>
      </Card>

      <section className="rounded-2xl bg-white p-2">
        <h2 className="px-4 pt-3 pb-2 text-base font-semibold">Лот бүр: юу зарсан, юу батлагдсан</h2>
        <div className={`${COLS} px-4 pt-1 pb-1 text-xs text-neutral-500`}>
          <span>Лот</span>
          <span>Төлөв</span>
          <span>Баримт</span>
          <span>Зөрүү</span>
          <span>Шийдвэр · битүүмж</span>
          <span />
        </div>
        <ul>
          {lots.map((l) => {
            const findings = l.reconciliation.findings.filter((f) => f.code !== "MISSING_DOC");
            return (
              <li key={l.terms.lotId} className={`${COLS} group relative rounded-xl px-4 py-3.5 hover:bg-neutral-50`}>
                <div className="min-w-0">
                  <Link href={`/lots/${l.terms.lotId}`} className="text-[15px] font-semibold text-neutral-900 after:absolute after:inset-0">
                    {l.terms.lotId}
                  </Link>
                  <p className="mt-0.5 text-xs text-neutral-500">
                    {fmtT(l.terms.quantityT, 0)} т · {l.terms.buyer}
                  </p>
                </div>
                <StatusBadge status={l.status} />
                <ul className="space-y-1 text-[13px]">
                  {SLOTS.map((s) => (
                    <li key={s} className={cn("flex items-center gap-2", l.docs[s] ? "text-neutral-800" : "text-neutral-400")}>
                      <span className={cn("size-1.5 rounded-full", l.docs[s] ? "bg-blue-600" : "bg-neutral-300")} />
                      {SLOT_SHORT[s]}
                    </li>
                  ))}
                </ul>
                <div className="min-w-0 text-[13px]">
                  {findings.length === 0 ? (
                    <span className="text-neutral-400">—</span>
                  ) : (
                    <ul className="space-y-1 text-neutral-800">
                      {findings.slice(0, 2).map((f, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-red-600" />
                          {f.message}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="min-w-0 text-[13px]">
                  {l.decision ? (
                    <>
                      <p className="font-medium text-neutral-900">{ACTION_PAST[l.decision.action]}</p>
                      {l.decision.seal?.explorerUrl ? (
                        <a href={l.decision.seal.explorerUrl} target="_blank" rel="noreferrer" className="relative z-10 mt-0.5 inline-flex items-center gap-1 font-mono text-xs text-neutral-500 hover:text-neutral-900">
                          {shortHash(l.decision.seal.txHash)} <ExternalLink className="size-3" />
                        </a>
                      ) : (
                        <p className="mt-0.5 font-mono text-xs text-neutral-500">{shortHash(l.decision.recordHash)}</p>
                      )}
                    </>
                  ) : (
                    <span className="text-neutral-400">Шийдвэр гараагүй</span>
                  )}
                </div>
                <ChevronRight className="size-4 text-neutral-300 group-hover:text-neutral-500" />
              </li>
            );
          })}
        </ul>
      </section>

      <section className="rounded-2xl bg-white p-2">
        <h2 className="px-4 pt-3 pb-2 text-base font-semibold">Үйл ажиллагаа</h2>
        <ol>
          {events.map((e, i) => {
            const Icon = ICON[e.kind];
            return (
              <li key={i} className="flex items-start gap-3 rounded-xl px-4 py-2.5">
                <Icon className="mt-0.5 size-4 shrink-0 text-neutral-400" strokeWidth={1.75} />
                <div className="min-w-0 flex-1">
                  <p className="text-neutral-900">{e.text}</p>
                  <p className="mt-0.5 text-xs text-neutral-500">
                    <Link href={`/lots/${e.lotId}`} className="font-medium text-neutral-700 hover:text-neutral-900">
                      {e.lotId}
                    </Link>{" "}
                    · {e.actor}
                  </p>
                </div>
                <time className="shrink-0 text-xs text-neutral-500 tabular-nums">{dots(fmtDateTime(e.at))}</time>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}

const COLS = "grid grid-cols-[minmax(0,1fr)_200px_170px_minmax(0,1.3fr)_190px_16px] items-start gap-x-6";

function Legend({ color, label, value }: { color: string; label: string; value: string }) {
  return (
    <li className="flex items-center gap-2">
      <span className={cn("size-2.5 rounded-full", color)} />
      {label} <span className="font-medium text-neutral-900 tabular-nums">{value}</span>
    </li>
  );
}
