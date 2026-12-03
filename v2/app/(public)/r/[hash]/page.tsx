import { CircleCheck, ExternalLink, TriangleAlert } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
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
    <div className="space-y-6">
      <div>
        <p className="text-xs tracking-wide text-neutral-500 uppercase">Лотын бүртгэл</p>
        <h1 className="mt-1 text-xl font-semibold tracking-tight">{lot?.terms.lotId ?? onChain?.lotId}</h1>
        {lot && (
          <p className="mt-1 text-sm text-neutral-500">
            {lot.terms.contractNo} · {lot.terms.product} · {fmtT(lot.terms.quantityT, 0)} т
          </p>
        )}
      </div>

      {consistent ? (
        <div className="flex items-start gap-2 rounded-lg border border-neutral-900 p-4 text-sm">
          <CircleCheck className="mt-0.5 size-5 shrink-0" />
          <div>
            <p className="font-medium">Нийтийн блокчэйн дээрх бүртгэлтэй тохирч байна.</p>
            <p className="mt-0.5 text-neutral-600">Доорх баримт, шийдвэрээс бүртгэлийн хээг дахин тооцоолж, блокчэйн дээрхтэй тулгав.</p>
          </div>
        </div>
      ) : (
        <div className="flex items-start gap-2 rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-900">
          <TriangleAlert className="mt-0.5 size-5 shrink-0" />
          <p className="font-medium">{onChain ? "Энд харуулсан мэдээлэл блокчэйн дээрх бүртгэлтэй таарахгүй байна." : "Блокчэйн дээр энэ бүртгэл олдсонгүй."}</p>
        </div>
      )}

      {d && (
        <section className="rounded-lg border border-neutral-200">
          <div className="border-b border-neutral-200 px-4 py-3 text-sm font-medium">Шийдвэр</div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 p-4 text-sm">
            <dt className="text-neutral-500">Шийдвэр</dt>
            <dd>{ACTION_PAST[d.action]}</dd>
            <dt className="text-neutral-500">Шалтгаан</dt>
            <dd>{d.reason}</dd>
            <dt className="text-neutral-500">Гаргасан</dt>
            <dd>Биржийн гэрээний хэрэгжилтийн хяналт</dd>
            <dt className="text-neutral-500">Огноо</dt>
            <dd className="tabular-nums">{fmtDateTime(d.decidedAt)}</dd>
          </dl>
        </section>
      )}

      {lot && (
        <section className="rounded-lg border border-neutral-200">
          <div className="border-b border-neutral-200 px-4 py-3 text-sm font-medium">Үндэслэсэн баримтууд</div>
          <ul className="divide-y divide-neutral-100">
            {d?.documents.map((ref) => {
              const doc = lot.docs[ref.slot];
              return (
                <li key={ref.slot} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                  <div>
                    <p>{SLOT_LABEL[ref.slot]}</p>
                    <p className="text-xs text-neutral-500">{doc?.issuer}</p>
                  </div>
                  <div className="text-right">
                    <p className="tabular-nums">{doc?.weightT !== undefined ? `${fmtT(doc.weightT, 2)} т` : doc?.quality ? `Ad ${doc.quality.ash}%` : ""}</p>
                    <Link href={`/verify?h=${ref.hash}`} className="font-mono text-xs text-neutral-500 hover:underline">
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
        <section className="rounded-lg border border-neutral-200 p-4 text-sm">
          <p className="font-medium">Нийтийн бүртгэл</p>
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5">
            <dt className="text-neutral-500">Бүртгэлийн хээ</dt>
            <dd className="font-mono text-xs break-all">{onChain.recordHash}</dd>
            <dt className="text-neutral-500">Битүүмжилсэн</dt>
            <dd className="tabular-nums">{fmtDateTime(onChain.sealedAt)}</dd>
            <dt className="text-neutral-500">Гүйлгээ</dt>
            <dd className="font-mono text-xs">
              {onChain.explorerUrl ? (
                <a href={onChain.explorerUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:underline">
                  {shortHash(onChain.txHash, 10)} <ExternalLink className="size-3" />
                </a>
              ) : (
                `${shortHash(onChain.txHash, 10)} (туршилтын горим)`
              )}
            </dd>
          </dl>
        </section>
      )}
    </div>
  );
}
