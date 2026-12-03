import Link from "next/link";
import { ArrowLeft, CheckCircle2, CircleDashed, ExternalLink, FileText, Gavel, ShieldCheck, Truck } from "lucide-react";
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

  return (
    <div className="space-y-6">
      <div>
        <Link href="/sellers" className="inline-flex items-center gap-1 text-sm text-neutral-500 hover:text-neutral-900">
          <ArrowLeft className="size-3.5" /> Худалдагчид
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-xl font-semibold tracking-tight">{name}</h1>
          <span className="rounded bg-blue-600 px-1.5 text-xs font-medium text-white">Демо</span>
        </div>
        <p className="mt-1 text-sm text-neutral-500">
          Нэг худалдагчийн бүрэн мөр: юу зарсан → ямар баримт хэнээс ирсэн → юу баталгаажсан. Баримтууд жишээ.{" "}
          <Link href={`/market/${DEMO_CODE}`} className="underline underline-offset-4">
            Демо арилжаа
          </Link>
        </p>
      </div>

      <div className="rounded-lg border border-neutral-200 bg-white p-4">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Fact k="Зарсан" v={`${lots.length} лот · ${fmtT(tonnes, 0)} т`} />
          <Fact k="Ирсэн баримт" v={`${docs} / ${lots.length * 4}`} />
          <Fact k="Баталгаажсан тонн" v={`${fmtT(verifiedT, 0)} т`} tone="ok" />
          <Fact k="Зөрүүтэй / саатуулсан тонн" v={`${fmtT(disputedT, 0)} т`} tone={disputedT > 0 ? "bad" : undefined} />
        </div>
        <div className="mt-4 flex h-2 overflow-hidden rounded-sm bg-neutral-200" title="Баталгаажсан / зөрүүтэй / хүлээгдэж буй">
          <div className="bg-neutral-900" style={{ width: `${(verifiedT / tonnes) * 100}%` }} />
          <div className="bg-red-500" style={{ width: `${(disputedT / tonnes) * 100}%` }} />
        </div>
        <p className="mt-2 text-xs text-neutral-500">Хар: гэрээ дүгнэсэн · Улаан: зөрүүтэй эсвэл саатуулсан · Саарал: баримт хүлээгдэж буй. Битүүмжилсэн шийдвэр: {sealed.length}</p>
      </div>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold">Лот бүр: юу зарсан, юу батлагдсан</h2>
        <div className="overflow-x-auto rounded-lg border border-neutral-200 bg-white">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-neutral-200 text-left text-xs text-neutral-500">
                <th className="px-4 py-2 font-medium">Лот</th>
                <th className="px-4 py-2 font-medium">Төлөв</th>
                <th className="px-4 py-2 font-medium">Баримт</th>
                <th className="px-4 py-2 font-medium">Зөрүү</th>
                <th className="px-4 py-2 font-medium">Шийдвэр · битүүмж</th>
              </tr>
            </thead>
            <tbody>
              {lots.map((l) => (
                <tr key={l.terms.lotId} className="group relative border-b border-neutral-100 align-top last:border-0 hover:bg-neutral-50">
                  <td className="px-4 py-3">
                    <Link href={`/lots/${l.terms.lotId}`} className="font-mono text-[13px] font-medium after:absolute after:inset-0">
                      {l.terms.lotId}
                    </Link>
                    <p className="text-xs text-neutral-500">{fmtT(l.terms.quantityT, 0)} т · {l.terms.buyer}</p>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={l.status} />
                  </td>
                  <td className="px-4 py-3">
                    <ul className="space-y-0.5 text-xs">
                      {SLOTS.map((s) => (
                        <li key={s} className={cn("flex items-center gap-1.5", l.docs[s] ? "text-neutral-800" : "text-neutral-400")}>
                          {l.docs[s] ? <CheckCircle2 className="size-3" /> : <CircleDashed className="size-3" />}
                          {SLOT_SHORT[s]}
                        </li>
                      ))}
                    </ul>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {l.reconciliation.findings.filter((f) => f.code !== "MISSING_DOC").length === 0 ? (
                      <span className="text-neutral-400">—</span>
                    ) : (
                      <ul className="space-y-0.5 text-red-700">
                        {l.reconciliation.findings.filter((f) => f.code !== "MISSING_DOC").slice(0, 2).map((f, i) => (
                          <li key={i}>{f.message}</li>
                        ))}
                      </ul>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {l.decision ? (
                      <>
                        <p className="font-medium text-neutral-900">{ACTION_PAST[l.decision.action]}</p>
                        {l.decision.seal?.explorerUrl ? (
                          <a href={l.decision.seal.explorerUrl} target="_blank" rel="noreferrer" className="relative z-10 inline-flex items-center gap-1 font-mono text-neutral-500 hover:text-neutral-900">
                            {shortHash(l.decision.seal.txHash)} <ExternalLink className="size-3" />
                          </a>
                        ) : (
                          <p className="font-mono text-neutral-500">{shortHash(l.decision.recordHash)}</p>
                        )}
                      </>
                    ) : (
                      <span className="text-neutral-400">Шийдвэр гараагүй</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold">Үйл ажиллагаа</h2>
        <ol className="rounded-lg border border-neutral-200 bg-white">
          {events.map((e, i) => {
            const Icon = ICON[e.kind];
            return (
              <li key={i} className="flex gap-3 border-b border-neutral-100 px-4 py-2.5 text-sm last:border-0">
                <Icon className="mt-0.5 size-4 shrink-0 text-neutral-400" />
                <div className="min-w-0 flex-1">
                  <p className="text-neutral-800">{e.text}</p>
                  <p className="text-xs text-neutral-500">
                    <Link href={`/lots/${e.lotId}`} className="font-mono hover:text-neutral-900">
                      {e.lotId}
                    </Link>{" "}
                    · {e.actor}
                  </p>
                </div>
                <time className="shrink-0 text-xs text-neutral-400 tabular-nums">{fmtDateTime(e.at)}</time>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}

function Fact({ k, v, tone }: { k: string; v: string; tone?: "ok" | "bad" }) {
  return (
    <div className="min-w-0">
      <p className="text-xs text-neutral-500">{k}</p>
      <p className={cn("mt-1 truncate text-lg font-semibold tabular-nums", tone === "bad" && "text-red-700")}>{v}</p>
    </div>
  );
}
