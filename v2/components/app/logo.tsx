export function Logo({ className }: { className?: string }) {
  return (
    <span className={className}>
      <span className="inline-flex items-center gap-2 font-semibold tracking-tight">
        <span className="grid size-6 place-items-center rounded-md bg-neutral-900 text-[11px] font-semibold text-white">BL</span>
        Black Ledger
      </span>
    </span>
  );
}
