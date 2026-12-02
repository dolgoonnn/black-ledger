import type { Metadata } from "next";
import { Geist_Mono, Golos_Text } from "next/font/google";
import { Header } from "@/components/app/header";
import { RoleProvider } from "@/components/app/role-context";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const golos = Golos_Text({
  variable: "--font-sans",
  subsets: ["latin", "cyrillic"],
  weight: ["400", "500", "600"],
});

const mono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Black Ledger",
  description: "Нүүрсний лотын баталгаат бүртгэл: жин, чанар, төлбөр, АМНАТ нэг бүртгэлд.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="mn">
      <body className={`${golos.variable} ${mono.variable} bg-neutral-50 font-sans text-neutral-900 antialiased`}>
        <RoleProvider>
          <Header />
          <main className="mx-auto max-w-[1440px] px-4 py-8 md:px-8">{children}</main>
          <Toaster position="top-center" richColors />
        </RoleProvider>
      </body>
    </html>
  );
}
