import Link from "next/link";
import { Activity, Building2, FileSearch, Inbox, LayoutDashboard, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/app/logo";
import { NavLink } from "@/components/app/nav-link";
import { ResetDemo } from "@/components/app/reset-demo";
import { OFFICER } from "@/lib/domain/labels";
import { service } from "@/lib/service";

export const dynamic = "force-dynamic";

export default function ConsoleLayout({ children }: { children: React.ReactNode }) {
  const open = service()
    .listLots()
    .filter((l) => l.status === "mismatch" || l.status === "ready").length;
  const network = service().notary.network;
  return (
    <div className="flex min-h-dvh">
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-neutral-200 bg-white md:flex">
        <div className="px-4 py-4">
          <Logo />
          <p className="mt-1 text-xs text-neutral-500">Монголын хөрөнгийн бирж · Нүүрс</p>
        </div>
        <nav className="flex flex-col gap-0.5 px-2">
          <p className="px-2.5 pt-3 pb-1 text-[11px] font-medium tracking-wide text-neutral-400 uppercase">Хяналт</p>
          <NavLink href="/control">
            <LayoutDashboard className="size-4" /> Хяналтын самбар
          </NavLink>
          <NavLink href="/market">
            <Activity className="size-4" /> Арилжааны бүртгэл
          </NavLink>
          <NavLink href="/sellers">
            <Building2 className="size-4" /> Худалдагчид
          </NavLink>
          <NavLink href="/" exact>
            <Inbox className="size-4" /> Лотууд
            {open > 0 && <span className="ml-auto rounded bg-neutral-900 px-1.5 text-[11px] font-medium text-white tabular-nums">{open}</span>}
          </NavLink>
          <p className="px-2.5 pt-4 pb-1 text-[11px] font-medium tracking-wide text-neutral-400 uppercase">Нийтийн</p>
          <NavLink href="/verify">
            <FileSearch className="size-4" /> Баримт шалгах
          </NavLink>
        </nav>
        <div className="mt-auto space-y-3 border-t border-neutral-200 p-4">
          <div className="flex items-center gap-2 text-xs text-neutral-500">
            <ShieldCheck className="size-3.5" />
            Нотариат: {network === "sepolia" ? "Ethereum Sepolia" : "Туршилтын горим"}
          </div>
          <div className="flex items-center gap-2.5">
            <span className="grid size-8 place-items-center rounded-full bg-neutral-200 text-xs font-medium text-neutral-700">ХА</span>
            <div className="min-w-0 text-xs leading-tight">
              <p className="truncate font-medium text-neutral-900">{OFFICER.split(" · ")[0]}</p>
              <p className="truncate text-neutral-500">{OFFICER.split(" · ")[1]}</p>
            </div>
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
            <Link href="/">Лотууд</Link>
            <Link href="/verify">Шалгах</Link>
          </nav>
        </header>
        <main className="mx-auto max-w-[1280px] px-4 py-6 md:px-8 md:py-8">{children}</main>
      </div>
    </div>
  );
}
