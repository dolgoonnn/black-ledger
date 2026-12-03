import type { Metadata } from "next";
import { VerifyTool } from "@/components/app/verify-tool";

export const metadata: Metadata = { title: "Баримт шалгах" };

export default async function VerifyPage({ searchParams }: { searchParams: Promise<{ h?: string }> }) {
  const { h } = await searchParams;
  const initial = h && /^0x[0-9a-fA-F]{64}$/.test(h) ? h.toLowerCase() : undefined;
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Баримт шалгах</h1>
        <p className="mt-1 text-sm text-neutral-600">
          Терминалын жингийн акт, лабораторийн дүн, гаалийн мэдүүлэг, хүлээн авалтын актыг оруулж, биржийн хяналтад бүртгэгдсэн эх хувь мөн эсэхийг шалгана.
        </p>
      </div>
      <VerifyTool initialHash={initial} />
    </div>
  );
}
