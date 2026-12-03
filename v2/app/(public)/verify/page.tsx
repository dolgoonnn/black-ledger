import type { Metadata } from "next";
import { FileSearch } from "lucide-react";
import { VerifyTool } from "@/components/app/verify-tool";

export const metadata: Metadata = { title: "Баримт шалгах" };

export default async function VerifyPage({ searchParams }: { searchParams: Promise<{ h?: string }> }) {
  const { h } = await searchParams;
  const initial = h && /^0x[0-9a-fA-F]{64}$/.test(h) ? h.toLowerCase() : undefined;
  return (
    <div className="mx-auto max-w-xl space-y-8 pt-6 md:pt-12">
      <div className="text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-white text-neutral-900">
          <FileSearch className="size-6" strokeWidth={1.75} />
        </span>
        <h1 className="mt-6 text-3xl font-semibold tracking-tight md:text-4xl">Баримт шалгах</h1>
        <p className="mx-auto mt-3 max-w-md text-[15px] leading-relaxed text-neutral-500">
          Терминалын жингийн акт, лабораторийн дүн, гаалийн мэдүүлэг, хүлээн авалтын актыг оруулж, биржийн хяналтад бүртгэгдсэн эх хувь мөн эсэхийг шалгана.
        </p>
      </div>
      <VerifyTool initialHash={initial} />
    </div>
  );
}
