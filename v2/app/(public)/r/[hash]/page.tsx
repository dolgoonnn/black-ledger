import { ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { dots } from "@/components/app/dash";
import { ACTION_PAST, SLOT_LABEL } from "@/lib/domain/labels";
import { buildRecord, recordHash } from "@/lib/domain/record";
import type { Hex } from "@/lib/domain/types";
import { fmtDateTime, fmtT, shortHash } from "@/lib/format";
import { isAppError, service } from "@/lib/service";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Лотын бүртгэл" };

/** Public record of one sealed decision. No login. The URL is what a QR code on the receipt points to. */
export default async function RecordPage({ params }: { params: Promise<{ hash: string }> }) {
  const { hash } = await params;
  if (!/^0x[0-9a-fA-F]{64}$/.test(hash)) notFound();
  let data;
  try {
    data = await service().publicRecord(hash.toLowerCase() as Hex);
  } catch (e) {
    if (isAppError(e) && e.code === "NOT_FOUND") notFound();
    throw e;
  }
  const { lot, onChain } = data;
  const d = lot?.decision;
  // Recompute the hash from the facts shown, so the page proves itself rather than trusting the DB.
  const recomputed = lot && d ? recordHash(buildRecord(lot, d.action, d.reason, d.decidedAt)) : undefined;
  const consistent = Boolean(onChain) && (!recomputed || recomputed === hash.toLowerCase());

  return (
    <div className="space-y-4 text-sm">
      <div className="pb-2">
        <p className="text-neutral-500">Лотын бүртгэл</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">{lot?.terms.lotId ?? onChain?.lotId}</h1>
        {lot && (
          <p className="mt-1.5 text-neutral-500">
            {lot.terms.contractNo} · {lot.terms.product} · {fmtT(lot.terms.quantityT, 0)} т
          </p>
        )}
      </div>

      {consistent ? (
        <div className="flex items-start gap-3 rounded-2xl bg-white px-6 py-5">
          <span className="mt-1.5 size-2.5 shrink-0 rounded-full bg-blue-600" />
          <div>
            <p className="text-[15px] font-semibold">Нийтийн блокчэйн дээрх бүртгэлтэй тохирч байна.</p>
            <p className="mt-1 text-neutral-500">Доорх баримт, шийдвэрээс бүртгэлийн хээг дахин тооцоолж, блокчэйн дээрхтэй тулгав.</p>
          </div>
        </div>
      ) : (
        <div className="flex items-start gap-3 rounded-2xl bg-red-600 px-6 py-5 text-white">
          <span className="mt-1.5 size-2.5 shrink-0 rounded-full bg-white" />
          <p className="text-[15px] font-semibold">{onChain ? "Энд харуулсан мэдээлэл блокчэйн дээрх бүртгэлтэй таарахгүй байна." : "Блокчэйн дээр энэ бүртгэл олдсонгүй."}</p>
        </div>
      )}

      {d && (
        <section className="rounded-2xl bg-white p-2">
          <h2 className="px-4 pt-3 pb-2 text-base font-semibold">Шийдвэр</h2>
          <dl className="space-y-1">
            <Row k="Шийдвэр" v={ACTION_PAST[d.action]} />
            <Row k="Шалтгаан" v={d.reason} />
            <Row k="Гаргасан" v="Биржийн гэрээний хэрэгжилтийн хяналт" />
            <Row k="Огноо" v={dots(fmtDateTime(d.decidedAt))} />
          </dl>
        </section>
      )}

      {lot && (
        <section className="rounded-2xl bg-white p-2">
          <h2 className="px-4 pt-3 pb-2 text-base font-semibold">Үндэслэсэн баримтууд</h2>
          <ul>
            {d?.documents.map((ref) => {
              const doc = lot.docs[ref.slot];
              return (
                <li key={ref.slot} className="flex flex-wrap items-center justify-between gap-2 rounded-xl px-4 py-3">
                  <div>
                    <p className="text-[15px] font-semibold">{SLOT_LABEL[ref.slot]}</p>
                    <p className="mt-0.5 text-xs text-neutral-500">{doc?.issuer}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold tabular-nums">{doc?.weightT !== undefined ? `${fmtT(doc.weightT, 2)} т` : doc?.quality ? `Ad ${doc.quality.ash}%` : ""}</p>
                    <Link href={`/verify?h=${ref.hash}`} className="mt-0.5 block font-mono text-xs text-neutral-500 hover:underline">
                      {shortHash(ref.hash)}
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {onChain && (
        <section className="rounded-2xl bg-white p-2">
          <h2 className="px-4 pt-3 pb-2 text-base font-semibold">Нийтийн бүртгэл</h2>
          <dl className="space-y-1">
            <Row k="Бүртгэлийн хээ" v={<span className="font-mono text-xs font-normal break-all">{onChain.recordHash}</span>} />
            <Row k="Битүүмжилсэн" v={dots(fmtDateTime(onChain.sealedAt))} />
            <Row
              k="Гүйлгээ"
              v={
                <span className="font-mono text-xs font-normal">
                  {onChain.explorerUrl ? (
                    <a href={onChain.explorerUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:underline">
                      {shortHash(onChain.txHash, 10)} <ExternalLink className="size-3" />
                    </a>
                  ) : (
                    `${shortHash(onChain.txHash, 10)} (туршилтын горим)`
                  )}
                </span>
              }
            />
          </dl>
        </section>
      )}
    </div>
  );
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-6 rounded-xl bg-neutral-50 px-4 py-2.5">
      <dt className="shrink-0 text-neutral-500">{k}</dt>
      <dd className="min-w-0 text-right font-medium text-neutral-900 tabular-nums">{v}</dd>
    </div>
  );
}
