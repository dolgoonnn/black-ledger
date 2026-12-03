import { SLOT_BASIS, SLOT_SHORT, SOURCE_LABEL } from "@/lib/domain/labels";
import type { LotView } from "@/lib/domain/types";
import { cn } from "@/lib/utils";

const num = (n: number, d = 2) => n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
const signed = (n: number, d = 2) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${num(Math.abs(n), d)}`;

/** The three weights side by side, each with who issued it, under which rule, and how far it is from the terminal. */
export function WeightCompare({ lot }: { lot: LotView }) {
  return (
    <div className="grid sm:grid-cols-3">
      {lot.reconciliation.weights.map((w, i) => {
        const doc = lot.docs[w.slot];
        const bad = w.within === false;
        return (
          <div key={w.slot} className={cn("min-w-0 px-5 py-4", "px-6 py-5", i > 0 && "border-t border-neutral-200 sm:border-t-0 sm:border-l")}>
            <p className="text-sm text-neutral-600">
              {SLOT_SHORT[w.slot]}
              {w.reference && <span className="ml-2 text-xs text-neutral-400">суурь</span>}
            </p>
            <p className={cn("mt-2 text-[2.75rem] leading-none font-semibold tracking-tight tabular-nums", bad ? "text-red-600" : w.weightT === undefined && "text-neutral-300")}>
              {w.weightT === undefined ? (
                "—"
              ) : (
                <>
                  {num(w.weightT)}
                  <span className="ml-1.5 text-xl font-medium tracking-normal">т</span>
                </>
              )}
            </p>
            <div className="mt-3 flex min-h-7 flex-wrap items-center gap-x-2 gap-y-1 text-sm">
              {w.reference ? null : w.weightT === undefined ? (
                <span className="text-neutral-500">Хүлээгдэж буй</span>
              ) : w.deltaBps !== undefined && w.deltaT !== undefined ? (
                <>
                  <span className={cn("rounded-md px-2 py-0.5 font-semibold tabular-nums", bad ? "bg-red-600 text-white" : "bg-blue-50 text-blue-700")}>
                    {signed(w.deltaBps / 100)}%
                  </span>
                  <span className={cn("tabular-nums", bad ? "font-medium text-red-700" : "text-neutral-600")}>{signed(w.deltaT)} т</span>
                </>
              ) : (
                <span className="text-neutral-500">Хүлээгдэж буй</span>
              )}
            </div>
            <p className="mt-3 text-xs leading-relaxed text-neutral-500">
              {doc ? (
                <>
                  <span className="text-neutral-800">{doc.issuer}</span> · {SLOT_BASIS[w.slot]}
                  {doc.extraction === "manual" && <span className="text-amber-700"> · {SOURCE_LABEL[doc.source]} · гараар</span>}
                </>
              ) : (
                SLOT_BASIS[w.slot]
              )}
            </p>
          </div>
        );
      })}
    </div>
  );
}
