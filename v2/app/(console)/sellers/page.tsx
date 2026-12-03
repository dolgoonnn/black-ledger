import type { Metadata } from "next";
import { SellerTable } from "@/components/app/seller-table";
import { isCoal, priceBook, sellerStats } from "@/lib/comex/analytics";
import Link from "next/link";
import { allTrades } from "@/lib/comex/history";
import { sellerHref } from "@/components/app/signal-chips";
import { service } from "@/lib/service";
import { fmtT } from "@/lib/format";

export const metadata: Metadata = { title: "Худалдагчид" };
export const dynamic = "force-dynamic";

export default async function SellersPage() {
  const coal = (await allTrades()).trades.filter(isCoal);
  const rows = sellerStats(coal, priceBook(coal));
  const total = rows.reduce((s, r) => s + r.tonnes, 0);
  const demo = service().listLots();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Худалдагчид</h1>
        <p className="mt-1 max-w-3xl text-sm text-neutral-500">
          МХБ-ийн арилжааны мэдээнд нэрээрээ нийтлэгдсэн худалдагч бүр: хэдэн лот зарсан, хэдэн лотын нийлүүлэлт баримтаар батлагдсан. Нэр, тоо бүгд нийтийн мэдээнээс.
        </p>
      </div>
      {demo.length > 0 && (
        <Link href={sellerHref(demo[0].seller)} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-blue-200 bg-blue-50/50 px-4 py-3 text-sm hover:bg-blue-50">
          <span>
            <span className="mr-2 rounded bg-blue-600 px-1.5 text-[11px] font-medium text-white">Демо</span>
            <b>{demo[0].seller}</b>: {demo.length} лот · {fmtT(demo.reduce((s, l) => s + l.quantityT, 0), 0)} т · баримт {demo.reduce((s, l) => s + l.docsReceived, 0)}/{demo.length * 4} ·{" "}
            {demo.filter((l) => l.status === "released").length} гэрээ дүгнэсэн
          </span>
          <span className="font-medium">Профайл →</span>
        </Link>
      )}
      <SellerTable rows={rows} total={total} />
    </div>
  );
}
