"use client";

import { CircleAlert, CircleCheck, Clock, FileSearch, Loader2 } from "lucide-react";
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
        className={cn(
          "flex cursor-pointer flex-col items-center gap-2 rounded-lg border border-dashed border-neutral-300 px-6 py-10 text-center transition-colors hover:bg-neutral-50",
          drag && "border-neutral-900 bg-neutral-50",
        )}
      >
        {pending ? <Loader2 className="size-6 animate-spin text-neutral-500" /> : <FileSearch className="size-6 text-neutral-400" />}
        <span className="text-sm font-medium">{pending ? "Шалгаж байна…" : "Баримтаа энд чирж оруулах эсвэл сонгох"}</span>
        <span className="text-xs text-neutral-500">PDF, зураг · файл таны төхөөрөмжөөс гарахгүй</span>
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
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">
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
      <Card tone="ok" icon={<CircleCheck className="size-5" />} title="Эх хувь. Нийтийн бүртгэлд битүүмжлэгдсэн.">
        <Rows
          rows={[
            ["Файл", fileName],
            ["Баримт", doc ? `${SLOT_LABEL[doc.slot]}${doc.docNo ? ` · ${doc.docNo}` : ""}` : undefined],
            ["Гаргагч", doc?.issuer],
            ["Лот", chain.lotId],
            ["Шийдвэр", ACTION_PAST[chain.action]],
            ["Битүүмжилсэн", fmtDateTime(chain.sealedAt)],
            ["Файлын хээ", shortHash(r.hash, 10)],
          ]}
        />
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href={`/r/${chain.recordHash}`} className="h-9 rounded-md bg-neutral-900 px-3 text-sm leading-9 font-medium text-white">
            Лотын бүртгэлийг харах
          </Link>
          {chain.explorerUrl && (
            <a href={chain.explorerUrl} target="_blank" rel="noreferrer" className="h-9 rounded-md border border-neutral-200 px-3 text-sm leading-9 font-medium">
              Блокчэйн дээр харах
            </a>
          )}
        </div>
      </Card>
    );
  }

  if (doc) {
    return (
      <Card tone="pending" icon={<Clock className="size-5" />} title="Бүртгэгдсэн. Шийдвэр хараахан битүүмжлэгдээгүй.">
        <Rows
          rows={[
            ["Файл", fileName],
            ["Баримт", `${SLOT_LABEL[doc.slot]}${doc.docNo ? ` · ${doc.docNo}` : ""}`],
            ["Гаргагч", doc.issuer],
            ["Лот", doc.lotId],
            ["Файлын хээ", shortHash(r.hash, 10)],
          ]}
        />
        <p className="mt-3 text-xs text-neutral-600">Биржийн хяналт энэ баримтыг хүлээн авсан. Лотын шийдвэр гарахад нийтийн бүртгэлд битүүмжлэгдэнэ.</p>
      </Card>
    );
  }

  return (
    <Card tone="bad" icon={<CircleAlert className="size-5" />} title="Бүртгэлд олдсонгүй.">
      <p className="text-sm">
        {fileName ? `«${fileName}»` : "Энэ хээтэй"} баримт биржийн хяналтын бүртгэлд болон нийтийн блокчэйнд байхгүй. Баримт өөрчлөгдсөн, эсвэл хяналтад хараахан ирээгүй байна.
      </p>
      <p className="mt-2 font-mono text-xs text-neutral-500">{shortHash(r.hash, 10)}</p>
    </Card>
  );
}

function Card({ tone, icon, title, children }: { tone: "ok" | "pending" | "bad"; icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div
      role="status"
      className={cn(
        "rounded-lg border p-5",
        tone === "ok" && "border-neutral-900 bg-white",
        tone === "pending" && "border-blue-200 bg-blue-50/50",
        tone === "bad" && "border-red-300 bg-red-50 text-red-900",
      )}
    >
      <div className="mb-3 flex items-center gap-2 font-medium">
        {icon}
        {title}
      </div>
      {children}
    </div>
  );
}

function Rows({ rows }: { rows: [string, string | undefined][] }) {
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 text-sm">
      {rows
        .filter((r): r is [string, string] => Boolean(r[1]))
        .map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-neutral-500">{k}</dt>
            <dd className="text-neutral-900">{v}</dd>
          </div>
        ))}
    </dl>
  );
}
