import { cn } from "@/lib/utils";
import { LOT_STATUS_LABEL } from "@/lib/domain/labels";
import type { LotStatus, StepStatus } from "@/lib/domain/types";

// Status colours: ok = blue, pending = amber, held/failed = red. No green on purpose.
export const LOT_TONE: Record<LotStatus, string> = {
  in_progress: "bg-amber-50 text-amber-800 ring-amber-200",
  paid: "bg-blue-50 text-blue-800 ring-blue-200",
  held: "bg-red-50 text-red-700 ring-red-200",
};

export function LotStatusBadge({ status, large }: { status: LotStatus; large?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full font-medium ring-1 ring-inset whitespace-nowrap",
        large ? "px-4 py-1.5 text-base" : "px-2.5 py-0.5 text-xs",
        LOT_TONE[status],
      )}
    >
      <span
        className={cn(
          "size-1.5 rounded-full",
          status === "paid" ? "bg-blue-600" : status === "held" ? "bg-red-600" : "bg-amber-500",
        )}
      />
      {LOT_STATUS_LABEL[status]}
    </span>
  );
}

export const STEP_DOT: Record<StepStatus, string> = {
  done: "bg-blue-600 text-white ring-blue-600",
  failed: "bg-red-600 text-white ring-red-600",
  pending: "bg-white text-muted-foreground ring-border",
};
