/** Shared pieces of the dashboard pages: white cards on the grey canvas, number cards, dotted dates. */

export const dots = (d: string) => d.replaceAll("-", ".");

export function Card({ className = "", children }: { className?: string; children: React.ReactNode }) {
  return <section className={`min-w-0 rounded-2xl bg-white p-6 ${className}`}>{children}</section>;
}

export function Kpi({ label, value, hint, tone }: { label: string; value: React.ReactNode; hint?: string; tone?: "warn" | "stop" }) {
  return (
    <div className="min-w-0 rounded-2xl bg-white p-6">
      <p className="flex items-center gap-2 truncate text-sm text-neutral-500">
        {tone && <span className={`size-2 shrink-0 rounded-full ${tone === "stop" ? "bg-red-600" : "bg-amber-500"}`} />}
        {label}
      </p>
      <p className="mt-2 text-3xl font-semibold tracking-tight whitespace-nowrap tabular-nums">{value}</p>
      {hint && <p className="mt-1.5 text-sm text-neutral-500">{hint}</p>}
    </div>
  );
}

export function PageHead({ title, aside }: { title: string; aside?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-6 pb-2">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      {aside && <p className="rounded-full bg-white px-3.5 py-1.5 text-sm whitespace-nowrap text-neutral-700">{aside}</p>}
    </div>
  );
}

/** Row of small upright bars: `filled` of `total` are coloured. */
export function Segments({ filled, total, color = "#2050e0", className = "" }: { filled: number; total: number; color?: string; className?: string }) {
  return (
    <span className={`flex gap-[3px] ${className}`} aria-hidden>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className="h-5 w-1.5 rounded-full" style={{ backgroundColor: i < filled ? color : "#e4e6f0" }} />
      ))}
    </span>
  );
}

/** Column grid shared by the document rows of the lot page and their header. */
export const DOC_COLS = "grid grid-cols-[minmax(0,1.1fr)_minmax(0,1.5fr)_170px_110px_190px] items-start gap-x-6";
