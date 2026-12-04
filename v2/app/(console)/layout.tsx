import Link from "next/link";
import { Boxes, Building2, ChartCandlestick, FileSearch, LayoutGrid, ShieldCheck, UserRound } from "lucide-react";
import { Logo, LogoMark } from "@/components/app/logo";
import { NavLink } from "@/components/app/nav-link";
import { ResetDemo } from "@/components/app/reset-demo";
import { OFFICER } from "@/lib/domain/labels";
import { service } from "@/lib/service";

export const dynamic = "force-dynamic";

export default async function ConsoleLayout({ children }: { children: React.ReactNode }) {
  const open = (await service().listLots())
    .filter((l) => l.status === "mismatch" || l.status === "ready").length;
  const network = service().notary.network;
  return (
    <div className="trams flex min-h-dvh">
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col bg-white p-3 md:flex">
        <div className="px-2 pt-3 pb-5">
          <div className="flex items-center gap-2.5">
            <LogoMark className="size-8 shrink-0 text-neutral-900" />
            <p className="text-base font-semibold tracking-tight text-neutral-900">BLACK LEDGER</p>
          </div>
          <p className="mt-2.5 text-xs text-neutral-500">Монголын хөрөнгийн бирж · Нүүрс</p>
        </div>
        <nav className="flex flex-col gap-1">
          <p className="px-3 pt-2 pb-1.5 text-xs text-neutral-400">Хяналт</p>
          <NavLink href="/control">
            <LayoutGrid className="size-[18px]" strokeWidth={1.75} /> Хяналтын самбар
          </NavLink>
          <NavLink href="/market">
            <ChartCandlestick className="size-[18px]" strokeWidth={1.75} /> Арилжааны бүртгэл
          </NavLink>
          <NavLink href="/sellers">
            <Building2 className="size-[18px]" strokeWidth={1.75} /> Нийлүүлэгчид
          </NavLink>
          <NavLink href="/" exact>
            <Boxes className="size-[18px]" strokeWidth={1.75} /> Лотууд
            {open > 0 && <span className="ml-auto text-sm font-medium tabular-nums opacity-60">{open}</span>}
          </NavLink>
          <p className="px-3 pt-5 pb-1.5 text-xs text-neutral-400">Нийтэд нээлттэй</p>
          <NavLink href="/verify">
            <FileSearch className="size-[18px]" strokeWidth={1.75} /> Баримт шалгах
          </NavLink>
        </nav>
        <div className="mt-auto space-y-3 rounded-2xl bg-neutral-50 p-4">
          <div className="flex items-center gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white text-neutral-700">
              <UserRound className="size-[18px]" strokeWidth={1.75} />
            </span>
            <div className="min-w-0 leading-tight">
              <p className="truncate text-sm font-semibold text-neutral-900">{OFFICER.split(" · ")[0]}</p>
              <p className="mt-0.5 truncate text-xs text-neutral-500">{OFFICER.split(" · ")[1]}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs text-neutral-600">
            <ShieldCheck className="size-3.5 shrink-0" />
            Нотариат: {network === "sepolia" ? "Ethereum Sepolia" : "Туршилтын горим"}
          </div>
          <ResetDemo />
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="flex items-center justify-between border-b border-neutral-200 bg-white px-4 py-3 md:hidden">
          <Logo />
          <nav className="flex gap-3 text-sm">
            <Link href="/control">Самбар</Link>
            <Link href="/market">Арилжаа</Link>
            <Link href="/sellers">Нийлүүлэгчид</Link>
            <Link href="/">Лотууд</Link>
            <Link href="/verify">Шалгах</Link>
          </nav>
        </header>
        <main className="mx-auto max-w-[1280px] min-[1600px]:max-w-none px-4 py-6 md:px-8 md:py-8">{children}</main>
      </div>
    </div>
  );
}

// logo: seal-corner mark
