"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PARTY_NAME, ROLE_LABEL } from "@/lib/domain/labels";
import type { Role } from "@/lib/domain/types";
import { cn } from "@/lib/utils";
import { ROLES, useRole } from "./role-context";

const NAV = [
  { href: "/", label: "Лотууд" },
  { href: "/royalty", label: "АМНАТ" },
  { href: "/verify", label: "Баримт шалгах" },
];

export function Header() {
  const pathname = usePathname();
  const { role, setRole } = useRole();
  return (
    <header className="sticky top-0 z-20 border-b bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-8 px-4 md:px-8">
        <Link href="/" className="flex items-center gap-2">
          <span className="grid size-8 place-items-center rounded-md bg-neutral-900 text-sm font-semibold text-white">BL</span>
          <span className="text-lg font-semibold tracking-tight">Black Ledger</span>
        </Link>
        <nav className="hidden items-center gap-1 sm:flex">
          {NAV.map((n) => {
            const active = n.href === "/" ? pathname === "/" || pathname.startsWith("/lots") : pathname.startsWith(n.href);
            return (
              <Link
                key={n.href}
                href={n.href}
                className={cn(
                  "rounded-md px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground",
                  active && "bg-neutral-100 text-foreground",
                )}
              >
                {n.label}
              </Link>
            );
          })}
        </nav>
        <div className="ml-auto flex items-center gap-3">
          <span className="hidden text-sm text-muted-foreground md:inline">Та:</span>
          <Select value={role} onValueChange={(v) => setRole(v as Role)}>
            <SelectTrigger className="w-[200px]" aria-label="Оролцогч">
              <SelectValue>{ROLE_LABEL[role]}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {ROLES.map((r) => (
                <SelectItem key={r} value={r}>
                  {ROLE_LABEL[r]} <span className="text-muted-foreground">· {PARTY_NAME[r]}</span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <nav className="flex gap-1 border-t px-4 py-2 sm:hidden">
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} className="rounded-md px-3 py-1 text-sm text-muted-foreground">
            {n.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
