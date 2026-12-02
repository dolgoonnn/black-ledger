export const fmtT = (t: number) => `${t.toLocaleString("en-US", { maximumFractionDigits: 3 })} тн`;

export const fmtUsdt = (s: string | number) =>
  `${Number(s).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USDT`;

export const fmtPct = (v: number) => `${v > 0 ? "+" : ""}${v.toLocaleString("en-US", { maximumFractionDigits: 2 })}%`;

export const shortHash = (h: string) => `${h.slice(0, 6)}…${h.slice(-4)}`;

export const fmtTime = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Ulaanbaatar",
  });
