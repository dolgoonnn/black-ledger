import Link from "next/link";

export default function LotNotFound() {
  return (
    <div className="mx-auto max-w-md py-20 text-center">
      <p className="text-sm font-medium">Лот олдсонгүй</p>
      <p className="mt-1 text-sm text-neutral-500">Дугаараа шалгана уу, эсвэл жагсаалтаас сонгоно уу.</p>
      <Link href="/?tab=all" className="mt-4 inline-block text-sm font-medium underline underline-offset-4">
        Бүх лот
      </Link>
    </div>
  );
}
