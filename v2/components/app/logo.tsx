/** Black Ledger logo mark ("seal corner"): a rounded square with a seal dot set into its bottom-right corner. */
export function LogoMark({ className = "size-[26px]" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden>
      <defs>
        <mask id="bl-seal">
          <rect width="48" height="48" fill="#fff" />
          <circle cx="37.5" cy="37.5" r="11.5" fill="#000" />
        </mask>
      </defs>
      <rect width="48" height="48" rx="11" fill="currentColor" mask="url(#bl-seal)" />
      <circle cx="37.5" cy="37.5" r="7.5" fill="currentColor" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={className}>
      <span className="inline-flex items-center gap-2.5 text-[15px] font-semibold tracking-tight text-neutral-900">
        <LogoMark />
        BLACK LEDGER
      </span>
    </span>
  );
}
