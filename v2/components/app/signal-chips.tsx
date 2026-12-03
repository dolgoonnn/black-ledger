import { sellerName, type Signal } from "@/lib/comex/analytics";
import { cn } from "@/lib/utils";

/** Published-data signals: neutral, never an accusation. Amber = worth a look. */
export function SignalChips({ signals, className }: { signals: Signal[]; className?: string }) {
  if (signals.length === 0) return null;
  return (
    <div className={cn("flex flex-wrap gap-x-4 gap-y-1", className)}>
      {signals.map((s) => (
        <span key={s.kind} className="inline-flex items-center gap-1.5 text-[13px] whitespace-nowrap text-neutral-700">
          <span className="size-1.5 rounded-full bg-amber-500" />
          {s.label}
        </span>
      ))}
    </div>
  );
}

export const sellerHref = (seller: string) => `/sellers/${encodeURIComponent(sellerName({ seller }))}`;
