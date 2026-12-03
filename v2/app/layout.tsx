import type { Metadata } from "next";
import { Geist_Mono, Golos_Text, Inter } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const golos = Golos_Text({ variable: "--font-sans", subsets: ["latin", "cyrillic"], weight: ["400", "500", "600"] });
const inter = Inter({ variable: "--font-inter", subsets: ["latin", "cyrillic"] });
const mono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Black Ledger", template: "%s · Black Ledger" },
  description: "Биржийн нүүрсний лот бүрийн нийлүүлэлтийг баримтаар тулгаж, шийдвэрийг нийтэд шалгагдахуйц битүүмжилнэ.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="mn">
      <body className={`${golos.variable} ${inter.variable} ${mono.variable} bg-neutral-50 font-sans text-neutral-900 antialiased`}>
        {children}
        <Toaster position="top-center" richColors />
      </body>
    </html>
  );
}
