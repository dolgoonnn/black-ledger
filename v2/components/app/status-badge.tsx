import { STATUS_LABEL } from "@/lib/domain/labels";
import type { LotStatus } from "@/lib/domain/types";
import { cn } from "@/lib/utils";

/** One color per status, used everywhere a status appears. */
export const STATUS_TONE: Record<LotStatus, string> = {
  awaiting_docs: "bg-neutral-100 text-neutral-700 ring-neutral-200",
  mismatch: "bg-red-50 text-red-700 ring-red-200",
  ready: "bg-blue-50 text-blue-700 ring-blue-200",
  released: "bg-slate-900 text-white ring-slate-900",
  held: "bg-red-600 text-white ring-red-600",
  retest: "bg-amber-50 text-amber-800 ring-amber-200",
};

const DOT: Record<LotStatus, string> = {
  awaiting_docs: "bg-neutral-400",
  mismatch: "bg-red-500",
  ready: "bg-blue-500",
  released: "bg-white",
  held: "bg-white",
  retest: "bg-amber-500",
};

export function StatusBadge({ status, className }: { status: LotStatus; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset", STATUS_TONE[status], className)}>
      <span className={cn("size-1.5 rounded-full", DOT[status])} />
      {STATUS_LABEL[status]}
    </span>
  );
}
