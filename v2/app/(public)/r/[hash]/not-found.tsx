import Link from "next/link";

export default function RecordNotFound() {
  return (
    <div className="py-16 text-center">
      <p className="text-sm font-medium">Ийм бүртгэл олдсонгүй</p>
      <p className="mt-1 text-sm text-neutral-500">Холбоос буруу, эсвэл шийдвэр хараахан битүүмжлэгдээгүй байна.</p>
      <Link href="/verify" className="mt-4 inline-block text-sm font-medium underline underline-offset-4">
        Баримтаар шалгах
      </Link>
    </div>
  );
}
