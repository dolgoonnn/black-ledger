import { handle, readDocument } from "@/lib/http/respond";
import { getSource, LedgerError } from "@/lib/source";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  return handle(async () => {
    const doc = await readDocument(await req.formData().catch(() => new FormData()));
    if (!doc) throw new LedgerError("VALIDATION", "Шалгах баримтаа хавсаргана уу.");
    return getSource().verify(doc.bytes);
  });
}
