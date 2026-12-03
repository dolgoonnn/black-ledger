import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { sellerHref } from "@/components/app/signal-chips";
import type { SellerStats } from "@/lib/comex/analytics";
import { fmtT } from "@/lib/format";

export const pct = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : "—");

export function SellerTable({ rows, total }: { rows: SellerStats[]; total: number }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-neutral-200 bg-white">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-neutral-200 text-left text-xs text-neutral-500">
            <th className="px-4 py-2 font-medium">Худалдагч</th>
            <th className="px-4 py-2 text-right font-medium">Арилжаа</th>
            <th className="px-4 py-2 text-right font-medium">Лот · тонн</th>
            <th className="hidden px-4 py-2 text-right font-medium md:table-cell">Зах зээлд эзлэх</th>
            <th className="hidden px-4 py-2 font-medium lg:table-cell">Сүүлд</th>
            <th className="px-4 py-2 font-medium">Нийлүүлэлтийн баримт</th>
            <th className="px-4 py-2 text-right font-medium">Анхаарах</th>
            <th className="w-8" />
          </tr>
        </thead>
        <tbody>
          {rows.map((s) => (
            <tr key={s.seller} className="group relative border-b border-neutral-100 last:border-0 hover:bg-neutral-50">
              <td className="px-4 py-3">
                <Link href={sellerHref(s.seller)} className="font-medium text-neutral-900 after:absolute after:inset-0">
                  {s.seller}
                </Link>
                <p className="max-w-xs truncate text-xs text-neutral-500">{s.categories.slice(0, 2).join(" · ")}</p>
              </td>
              <td className="px-4 py-3 text-right tabular-nums">{s.trades}</td>
              <td className="px-4 py-3 text-right whitespace-nowrap tabular-nums">
                {s.lots.toLocaleString("en-US")} лот<p className="text-xs text-neutral-500">{fmtT(s.tonnes, 0)} т</p>
              </td>
              <td className="hidden px-4 py-3 text-right tabular-nums md:table-cell">{pct(s.tonnes, total)}</td>
              <td className="hidden px-4 py-3 text-xs whitespace-nowrap text-neutral-500 lg:table-cell">{s.last}</td>
              <td className="px-4 py-3 text-xs whitespace-nowrap text-neutral-500 tabular-nums">0 / {s.lots.toLocaleString("en-US")} лот</td>
              <td className="px-4 py-3 text-right tabular-nums">{s.flagged > 0 ? <span className="text-amber-700">{s.flagged}</span> : <span className="text-neutral-300">0</span>}</td>
              <td className="pr-3 text-neutral-300 group-hover:text-neutral-500">
                <ChevronRight className="size-4" />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

