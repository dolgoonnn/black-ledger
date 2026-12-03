import { sellerName, type Signal } from "@/lib/comex/analytics";
import { cn } from "@/lib/utils";

/** Published-data signals: neutral, never an accusation. Amber = worth a look. */
export function SignalChips({ signals, className }: { signals: Signal[]; className?: string }) {
  if (signals.length === 0) return null;
  return (
    <div className={cn("flex flex-wrap gap-1", className)}>
      {signals.map((s) => (
        <span key={s.kind} className="rounded bg-amber-50 px-1.5 py-0.5 text-[11px] whitespace-nowrap text-amber-800 ring-1 ring-amber-200 ring-inset">
          {s.label}
        </span>
      ))}
    </div>
  );
}

export const sellerHref = (seller: string) => `/sellers/${encodeURIComponent(sellerName({ seller }))}`;
