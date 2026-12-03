"use client";

import { Loader2, Plus } from "lucide-react";
import { dots } from "@/components/app/dash";
import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { keccak256 } from "viem";
import { api } from "@/lib/api/client";
import { ACTION_PAST, SLOT_LABEL } from "@/lib/domain/labels";
import type { VerifyResult } from "@/lib/domain/types";
import { fmtDateTime, shortHash } from "@/lib/format";
import { cn } from "@/lib/utils";

export function VerifyTool({ initialHash }: { initialHash?: string }) {
  const [pending, start] = useTransition();
  const [fileName, setFileName] = useState<string>();
  const [result, setResult] = useState<VerifyResult>();
  const [error, setError] = useState<string>();
  const [drag, setDrag] = useState(false);

  function run(hash: string, name?: string) {
    setFileName(name);
    setError(undefined);
    start(async () => {
      try {
        setResult(await api.verifyHash(hash));
      } catch (e) {
        setResult(undefined);
        setError(e instanceof Error ? e.message : "Алдаа");
      }
    });
  }

  async function onFile(f: File) {
    // Hash in the browser: the document itself never leaves this device.
    const hash = keccak256(new Uint8Array(await f.arrayBuffer()));
    run(hash, f.name);
  }

  useEffect(() => {
    if (initialHash) run(initialHash);
    // Runs once for a QR/link prefill.
  }, [initialHash]);

  return (
    <div className="space-y-4">
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          const f = e.dataTransfer.files[0];
          if (f) void onFile(f);
        }}
        className="block cursor-pointer rounded-3xl bg-white p-3"
      >
        <span
          className={cn(
            "flex flex-col items-center rounded-2xl border-2 border-dashed border-neutral-200 px-6 py-12 text-center transition-colors hover:border-neutral-300 hover:bg-neutral-50",
            drag && "border-blue-600 bg-blue-50",
          )}
        >
          <span className="grid size-12 place-items-center rounded-full bg-neutral-100 text-neutral-700">
            {pending ? <Loader2 className="size-5 animate-spin" /> : <Plus className="size-5" />}
          </span>
          <span className="mt-4 text-base font-semibold text-neutral-900">{pending ? "Шалгаж байна…" : "Баримтаа энд чирж оруулах эсвэл сонгох"}</span>
          <span className="mt-1 text-sm text-neutral-500">PDF, зураг · файл таны төхөөрөмжөөс гарахгүй</span>
          {!pending && <span className="mt-6 flex h-11 items-center rounded-full bg-neutral-900 px-6 text-sm font-medium text-white">Файл сонгох</span>}
        </span>
        <input
          type="file"
          className="sr-only"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void onFile(f);
            e.target.value = "";
          }}
        />
      </label>

      {error && (
        <div className="flex items-start gap-3 rounded-2xl bg-white px-6 py-4 text-sm text-neutral-800" role="alert">
          <span className="mt-1.5 size-2.5 shrink-0 rounded-full bg-red-600" />
          {error}
        </div>
      )}
      {result && !pending && <Result r={result} fileName={fileName} />}
    </div>
  );
}

function Result({ r, fileName }: { r: VerifyResult; fileName?: string }) {
  const chain = r.onChain;
  const doc = r.document;

  if (chain) {
    return (
      <Card tone="ok" title="Эх хувь. Нийтийн бүртгэлд битүүмжлэгдсэн.">
        <Rows
          rows={[
            ["Файл", fileName],
            ["Баримт", doc ? `${SLOT_LABEL[doc.slot]}${doc.docNo ? ` · ${doc.docNo}` : ""}` : undefined],
            ["Гаргагч", doc?.issuer],
            ["Лот", chain.lotId],
            ["Шийдвэр", ACTION_PAST[chain.action]],
            ["Битүүмжилсэн", dots(fmtDateTime(chain.sealedAt))],
            ["Файлын хээ", shortHash(r.hash, 10)],
          ]}
        />
        <div className="mt-6 flex flex-wrap gap-2">
          <Link href={`/r/${chain.recordHash}`} className="h-11 rounded-full bg-neutral-900 px-6 text-sm leading-[44px] font-medium text-white">
            Лотын бүртгэлийг харах
          </Link>
          {chain.explorerUrl && (
            <a href={chain.explorerUrl} target="_blank" rel="noreferrer" className="h-11 rounded-full bg-neutral-100 px-6 text-sm leading-[44px] font-medium text-neutral-900">
              Блокчэйн дээр харах
            </a>
          )}
        </div>
      </Card>
    );
  }

  if (doc) {
    return (
      <Card tone="pending" title="Бүртгэгдсэн. Шийдвэр хараахан битүүмжлэгдээгүй.">
        <Rows
          rows={[
            ["Файл", fileName],
            ["Баримт", `${SLOT_LABEL[doc.slot]}${doc.docNo ? ` · ${doc.docNo}` : ""}`],
            ["Гаргагч", doc.issuer],
            ["Лот", doc.lotId],
            ["Файлын хээ", shortHash(r.hash, 10)],
          ]}
        />
        <p className="mt-4 text-sm text-neutral-500">Биржийн хяналт энэ баримтыг хүлээн авсан. Лотын шийдвэр гарахад нийтийн бүртгэлд битүүмжлэгдэнэ.</p>
      </Card>
    );
  }

  return (
    <Card tone="bad" title="Бүртгэлд олдсонгүй.">
      <p className="text-sm">
        {fileName ? `«${fileName}»` : "Энэ хээтэй"} баримт биржийн хяналтын бүртгэлд болон нийтийн блокчэйнд байхгүй. Баримт өөрчлөгдсөн, эсвэл хяналтад хараахан ирээгүй байна.
      </p>
      <p className="mt-2 font-mono text-xs text-white/80">{shortHash(r.hash, 10)}</p>
    </Card>
  );
}

function Card({ tone, title, children }: { tone: "ok" | "pending" | "bad"; title: string; children: React.ReactNode }) {
  return (
    <div role="status" className={cn("rounded-2xl p-6", tone === "ok" && "bl-rise bg-white", tone === "pending" && "bg-white", tone === "bad" && "bl-stop-card bg-red-600 text-white")}>
      <div className="mb-4 flex items-start gap-3 text-lg font-semibold">
        <span className={cn("mt-2 size-2.5 shrink-0 rounded-full", tone === "ok" && "bg-blue-600", tone === "pending" && "bg-neutral-400", tone === "bad" && "bg-white")} />
        {title}
      </div>
      {children}
    </div>
  );
}

function Rows({ rows }: { rows: [string, string | undefined][] }) {
  return (
    <dl className="space-y-1 text-sm">
      {rows
        .filter((r): r is [string, string] => Boolean(r[1]))
        .map(([k, v]) => (
          <div key={k} className="flex items-baseline justify-between gap-6 rounded-xl bg-neutral-50 px-4 py-2.5">
            <dt className="shrink-0 text-neutral-500">{k}</dt>
            <dd className="min-w-0 text-right font-medium break-words text-neutral-900">{v}</dd>
          </div>
        ))}
    </dl>
  );
}
