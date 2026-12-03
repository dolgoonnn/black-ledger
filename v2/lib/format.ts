const TZ = "Asia/Ulaanbaatar";

export const fmtT = (n: number | undefined, digits = 1) =>
  n === undefined ? "—" : n.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });

export const fmtUsd = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Amount with its ISO currency as the exchange published it (USD, CNY …). */
export const fmtMoney = (n: number | undefined, currency: string, digits = 1) =>
  n === undefined ? "—" : `${n.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: digits })} ${currency}`;

export const fmtPct = (bps: number | undefined) =>
  bps === undefined ? "—" : `${bps > 0 ? "+" : ""}${(bps / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;

export const fmtDate = (iso: string | undefined) =>
  iso ? new Date(iso).toLocaleDateString("en-CA", { timeZone: TZ }) : "—";

export const fmtDateTime = (iso: string | undefined) =>
  iso
    ? new Date(iso).toLocaleString("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).replace(",", "")
    : "—";

/** Whole days since an ISO date, for aging columns. */
export const daysSince = (iso: string | undefined, now = new Date()) =>
  iso ? Math.max(0, Math.floor((now.getTime() - new Date(iso).getTime()) / 86_400_000)) : undefined;

export const shortHash = (h: string, n = 6) => `${h.slice(0, 2 + n)}…${h.slice(-4)}`;
