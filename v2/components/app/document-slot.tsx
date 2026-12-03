"use client";

import { FileText, Loader2, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { ApiFailure, api } from "@/lib/api/client";
import { QUALITY_LABEL, SLOT_BASIS, SLOT_LABEL, SOURCE_LABEL } from "@/lib/domain/labels";
import type { DocumentRecord, LotView, Quality, Slot } from "@/lib/domain/types";
import { fmtDateTime, fmtT, shortHash } from "@/lib/format";
import { DOC_COLS } from "@/components/app/dash";

const dots = (d: string) => d.replaceAll("-", ".");
import { cn } from "@/lib/utils";

type WeightRow = LotView["reconciliation"]["weights"][number];
const num = (n: number, d = 2) => n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
const signed = (n: number, d = 2) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${num(Math.abs(n), d)}`;

const QUALITY_KEYS = Object.keys(QUALITY_LABEL) as (keyof Quality)[];

/** One required document as a table row. Empty: a drop target. Filled: what we read from it, who issued it, how far it is from the terminal. */
export function DocumentSlot({ lotId, slot, doc, locked, weight }: { lotId: string; slot: Slot; doc?: DocumentRecord; locked: boolean; weight?: WeightRow }) {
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

  const name = (
    <div className="min-w-0">
      <p className="text-[15px] font-semibold text-neutral-900">{SLOT_LABEL[slot]}</p>
      <p className="mt-0.5 text-xs text-neutral-500">{SLOT_BASIS[slot]}</p>
    </div>
  );

  if (doc) {
    const manual = doc.extraction === "manual";
    const bad = weight?.within === false;
    return (
      <li className={cn(DOC_COLS, "rounded-xl px-4 py-3.5", bad && "bg-red-50")}>
        {name}
        <div className="min-w-0">
          <p className="text-neutral-900">{doc.issuer}</p>
          <p className="mt-0.5 text-xs text-neutral-500">
            {doc.docNo && <>{doc.docNo} · </>}
            <span className={cn(manual && "text-amber-700")}>
              {SOURCE_LABEL[doc.source]}
              {manual && " · гараар"}
            </span>
          </p>
        </div>
        <div className="text-right whitespace-nowrap tabular-nums">
          {doc.weightT !== undefined ? (
            <span className={cn("text-[15px] font-semibold", bad ? "text-red-700" : "text-neutral-900")}>{fmtT(doc.weightT, 2)} т</span>
          ) : doc.quality ? (
            <span className="text-neutral-900">
              Ad {doc.quality.ash}% · Qnet {doc.quality.calorific.toLocaleString("en-US")}
            </span>
          ) : null}
        </div>
        <div className="text-right whitespace-nowrap tabular-nums">
          {weight?.reference ? (
            <span className="text-xs text-neutral-500">суурь</span>
          ) : weight?.deltaT !== undefined && weight.deltaBps !== undefined ? (
            <>
              <p className={cn(bad ? "font-semibold text-red-700" : "text-neutral-700")}>{signed(weight.deltaT)} т</p>
              <p className={cn("text-xs", bad ? "text-red-700" : "text-neutral-500")}>{signed(weight.deltaBps / 100)}%</p>
            </>
          ) : null}
        </div>
        <div className="text-xs whitespace-nowrap text-neutral-500">
          <span className="flex items-center justify-end gap-3">
            {doc.extraction === "recognized" ? (
              <a href={`/samples/${doc.fileName}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-neutral-900 hover:underline" title={doc.fileName}>
                <FileText className="size-3.5" /> <span className="font-mono">{shortHash(doc.hash)}</span>
              </a>
            ) : (
              <span className="inline-flex items-center gap-1" title={doc.fileName}>
                <FileText className="size-3.5" /> <span className="font-mono">{shortHash(doc.hash)}</span>
              </span>
            )}
            {!locked && (
              <button type="button" onClick={remove} disabled={pending} className="text-neutral-400 hover:text-red-600" aria-label="Баримт хасах">
                <Trash2 className="size-3.5" />
              </button>
            )}
          </span>
          <p className="mt-0.5 text-right tabular-nums">{dots(fmtDateTime(doc.uploadedAt))}</p>
        </div>
      </li>
    );
  }

  if (manualFor) {
    return (
      <li className={cn(DOC_COLS, "rounded-xl bg-amber-50 px-4 py-3.5")}>
        {name}
        <div className="col-span-4">
          <form
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              send(manualFor, new FormData(e.currentTarget));
            }}
          >
            <p className="text-xs text-amber-800">
              «{manualFor.name}» файлыг автоматаар уншиж чадсангүй. Эх баримтаас утгыг гараар оруулна уу. Гараар оруулсан гэж тэмдэглэгдэнэ.
            </p>
            <div className="flex flex-wrap items-end gap-2">
              {slot === "lab" ? (
                QUALITY_KEYS.map((k) => <Field key={k} name={k} label={`${QUALITY_LABEL[k].name}${QUALITY_LABEL[k].unit ? `, ${QUALITY_LABEL[k].unit}` : ""}`} />)
              ) : (
                <Field name="weightT" label="Жин, тонн" />
              )}
              <Field name="issuer" label="Гаргагч" type="text" required={false} />
              <Field name="docNo" label="Баримтын дугаар" type="text" required={false} />
              <button type="submit" disabled={pending} className="h-9 rounded-full bg-neutral-900 px-4 text-sm font-medium text-white disabled:opacity-50">
                {pending ? "Хадгалж байна…" : "Хадгалах"}
              </button>
              <button type="button" onClick={() => setManualFor(null)} className="h-9 rounded-full px-4 text-sm text-neutral-600 hover:bg-white">
                Болих
              </button>
            </div>
          </form>
        </div>
      </li>
    );
  }

  return (
    <li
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
      className={cn(DOC_COLS, "items-center rounded-xl bg-neutral-50 px-4 py-3.5 transition-colors", drag && "bg-blue-50")}
    >
      {name}
      <div className="col-span-3 text-neutral-500">
        {pending ? (
          <span className="inline-flex items-center gap-2">
            <Loader2 className="size-4 animate-spin" /> Уншиж байна…
          </span>
        ) : locked ? (
          "Ирүүлээгүй"
        ) : (
          "PDF, зураг чирж оруулах"
        )}
      </div>
      <div className="text-right">
        {!locked && !pending && (
          <button type="button" onClick={() => input.current?.click()} className="h-9 rounded-full bg-white px-4 text-sm font-medium text-neutral-900 hover:bg-neutral-200">
            Файл сонгох
          </button>
        )}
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
    </li>
  );
}

function Field({ name, label, type = "number", required = true }: { name: string; label: string; type?: string; required?: boolean }) {
  return (
    <label className="flex w-32 flex-col gap-1 text-xs text-neutral-600">
      {label}
      <input
        name={name}
        type={type}
        step="any"
        min={type === "number" ? 0 : undefined}
        required={required}
        className="h-9 rounded-lg bg-white px-3 text-sm text-neutral-900 tabular-nums outline-none focus:ring-2 focus:ring-neutral-300"
      />
    </label>
  );
}
