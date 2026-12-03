import Link from "next/link";
import { Logo } from "@/components/app/logo";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-white">
      <header className="border-b border-neutral-200">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <Link href="/verify">
            <Logo />
          </Link>
          <span className="text-xs text-neutral-500">Нийтийн шалгалт · нэвтрэх шаардлагагүй</span>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-8">{children}</main>
      <footer className="mx-auto max-w-3xl px-4 pb-10 text-xs leading-relaxed text-neutral-500">
        Файл таны төхөөрөмжөөс гарахгүй. Хөтөч файлын хурууны хээг (keccak-256) тооцоолж, зөвхөн түүнийг биржийн бүртгэл болон нийтийн блокчэйнтэй тулгана.
      </footer>
    </div>
  );
}
