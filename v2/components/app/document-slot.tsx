"use client";

import { FileCheck2, FileWarning, Loader2, Trash2, Upload } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { ApiFailure, api } from "@/lib/api/client";
import { QUALITY_LABEL, SLOT_BASIS, SLOT_LABEL, SOURCE_LABEL } from "@/lib/domain/labels";
import type { DocumentRecord, Quality, Slot } from "@/lib/domain/types";
import { fmtDateTime, fmtT, shortHash } from "@/lib/format";
import { cn } from "@/lib/utils";

const QUALITY_KEYS = Object.keys(QUALITY_LABEL) as (keyof Quality)[];

/** One required document. Empty: a drop zone. Filled: what we read from it and where it came from. */
export function DocumentSlot({ lotId, slot, doc, locked }: { lotId: string; slot: Slot; doc?: DocumentRecord; locked: boolean }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();
  const [drag, setDrag] = useState(false);
  const [manualFor, setManualFor] = useState<File | null>(null);

  function send(file: File, manual?: FormData) {
    start(async () => {
      const form = manual ?? new FormData();
      form.set("file", file);
      try {
        await api.upload(lotId, slot, form);
        setManualFor(null);
        toast.success(`${SLOT_LABEL[slot]} бүртгэгдлээ`);
        router.refresh();
      } catch (e) {
        if (e instanceof ApiFailure && e.code === "NEEDS_MANUAL" && !manual) {
          setManualFor(file);
          return;
        }
        toast.error(e instanceof Error ? e.message : "Алдаа");
      }
    });
  }

  function remove() {
    start(async () => {
      try {
        await api.remove(lotId, slot);
        router.refresh();
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Алдаа");
      }
    });
  }

  const header = (
    <div className="flex items-start justify-between gap-2">
      <div className="min-w-0">
        <p className="text-sm font-medium text-neutral-900">{SLOT_LABEL[slot]}</p>
        <p className="text-xs text-neutral-500">{SLOT_BASIS[slot]}</p>
      </div>
      {doc ? (
        doc.extraction === "manual" ? (
          <FileWarning className="size-4 shrink-0 text-amber-600" aria-label="Гараар оруулсан" />
        ) : (
          <FileCheck2 className="size-4 shrink-0 text-neutral-700" aria-label="Бүртгэгдсэн" />
        )
      ) : null}
    </div>
  );

  if (doc) {
    return (
      <div className="flex flex-col gap-3 rounded-lg border border-neutral-200 bg-white p-4">
        {header}
        <div className="text-2xl font-semibold tracking-tight tabular-nums">
          {doc.weightT !== undefined ? (
            <>
              {fmtT(doc.weightT, 2)} <span className="text-sm font-normal text-neutral-500">т</span>
            </>
          ) : doc.quality ? (
            <span className="text-base font-medium">
              Ad {doc.quality.ash}% · Qnet {doc.quality.calorific.toLocaleString("en-US")}
            </span>
          ) : null}
        </div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
          <dt className="text-neutral-500">Гаргагч</dt>
          <dd className="truncate text-neutral-800">{doc.issuer}</dd>
          {doc.docNo && (
            <>
              <dt className="text-neutral-500">Дугаар</dt>
              <dd className="text-neutral-800">{doc.docNo}</dd>
            </>
          )}
          <dt className="text-neutral-500">Эх үүсвэр</dt>
          <dd className={cn("text-neutral-800", doc.extraction === "manual" && "text-amber-700")}>
            {SOURCE_LABEL[doc.source]}
            {doc.extraction === "manual" && " · гараар"}
          </dd>
          <dt className="text-neutral-500">Хээ</dt>
          <dd className="font-mono text-neutral-600" title={doc.hash}>
            {shortHash(doc.hash)}
          </dd>
        </dl>
        <div className="mt-auto flex items-center justify-between border-t border-neutral-100 pt-2 text-xs text-neutral-500">
          {doc.extraction === "recognized" ? (
            <a href={`/samples/${doc.fileName}`} target="_blank" rel="noreferrer" className="truncate hover:text-neutral-900 hover:underline">
              {doc.fileName}
            </a>
          ) : (
            <span className="truncate">{doc.fileName}</span>
          )}
          <span className="flex shrink-0 items-center gap-2">
            {fmtDateTime(doc.uploadedAt)}
            {!locked && (
              <button type="button" onClick={remove} disabled={pending} className="text-neutral-400 hover:text-red-600" aria-label="Баримт хасах">
                <Trash2 className="size-3.5" />
              </button>
            )}
          </span>
        </div>
      </div>
    );
  }

  if (manualFor) {
    return (
      <form
        className="flex flex-col gap-3 rounded-lg border border-amber-300 bg-amber-50/40 p-4"
        onSubmit={(e) => {
          e.preventDefault();
          send(manualFor, new FormData(e.currentTarget));
        }}
      >
        {header}
        <p className="text-xs text-amber-800">
          «{manualFor.name}» файлыг автоматаар уншиж чадсангүй. Эх баримтаас утгыг гараар оруулна уу. Гараар оруулсан гэж тэмдэглэгдэнэ.
        </p>
        {slot === "lab" ? (
          <div className="grid grid-cols-2 gap-2">
            {QUALITY_KEYS.map((k) => (
              <Field key={k} name={k} label={`${QUALITY_LABEL[k].name}${QUALITY_LABEL[k].unit ? `, ${QUALITY_LABEL[k].unit}` : ""}`} />
            ))}
          </div>
        ) : (
          <Field name="weightT" label="Жин, тонн" />
        )}
        <div className="grid grid-cols-2 gap-2">
          <Field name="issuer" label="Гаргагч" type="text" required={false} />
          <Field name="docNo" label="Баримтын дугаар" type="text" required={false} />
        </div>
        <div className="flex gap-2">
          <button type="submit" disabled={pending} className="h-8 rounded-md bg-neutral-900 px-3 text-sm font-medium text-white disabled:opacity-50">
            {pending ? "Хадгалж байна…" : "Хадгалах"}
          </button>
          <button type="button" onClick={() => setManualFor(null)} className="h-8 rounded-md px-3 text-sm text-neutral-600 hover:bg-neutral-100">
            Болих
          </button>
        </div>
      </form>
    );
  }

  return (
    <div
      onDragOver={(e) => {
        if (locked) return;
        e.preventDefault();
        setDrag(true);
      }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDrag(false);
        const f = e.dataTransfer.files[0];
        if (f && !locked) send(f);
      }}
      className={cn(
        "flex flex-col gap-3 rounded-lg border border-dashed border-neutral-300 bg-white p-4 transition-colors",
        drag && "border-neutral-900 bg-neutral-50",
      )}
    >
      {header}
      <div className="flex flex-1 flex-col items-center justify-center gap-2 py-4 text-center">
        {pending ? (
          <>
            <Loader2 className="size-5 animate-spin text-neutral-500" />
            <p className="text-xs text-neutral-500">Уншиж байна…</p>
          </>
        ) : locked ? (
          <p className="text-xs text-neutral-500">Ирүүлээгүй</p>
        ) : (
          <>
            <Upload className="size-5 text-neutral-400" />
            <p className="text-xs text-neutral-500">PDF, зураг чирж оруулах</p>
            <button
              type="button"
              onClick={() => input.current?.click()}
              className="h-8 rounded-md border border-neutral-200 px-3 text-sm font-medium hover:bg-neutral-50"
            >
              Файл сонгох
            </button>
          </>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept="application/pdf,image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) send(f);
          e.target.value = "";
        }}
      />
    </div>
  );
}

function Field({ name, label, type = "number", required = true }: { name: string; label: string; type?: string; required?: boolean }) {
  return (
    <label className="flex flex-col gap-1 text-xs text-neutral-600">
      {label}
      <input
        name={name}
        type={type}
        step="any"
        min={type === "number" ? 0 : undefined}
        required={required}
        className="h-8 rounded-md border border-neutral-200 bg-white px-2 text-sm text-neutral-900 tabular-nums outline-none focus:border-neutral-500"
      />
    </label>
  );
}
