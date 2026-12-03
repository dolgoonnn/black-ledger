import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { Logo } from "@/components/app/logo";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="trams min-h-dvh bg-[#f3f4f9]">
      <header>
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 pt-6 pb-2">
          <Link href="/verify">
            <Logo />
          </Link>
          <span className="rounded-full bg-white px-3.5 py-1.5 text-xs text-neutral-700">Нийтийн шалгалт · нэвтрэх шаардлагагүй</span>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-8">{children}</main>
      <footer className="mx-auto flex max-w-xl items-start justify-center gap-2 px-4 pb-10 text-xs leading-relaxed text-neutral-500">
        <ShieldCheck className="mt-0.5 size-3.5 shrink-0" />
        Файл таны төхөөрөмжөөс гарахгүй. Хөтөч файлын хурууны хээг (keccak-256) тооцоолж, зөвхөн түүнийг биржийн бүртгэл болон нийтийн блокчэйнтэй тулгана.
      </footer>
    </div>
  );
}
