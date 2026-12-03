import { handle } from "@/lib/http/respond";
import { AppError, service } from "@/lib/service";
import type { Hex } from "@/lib/domain/types";

export const dynamic = "force-dynamic";

/** Public record: the sealed decision and what the chain says about it. */
export async function GET(_req: Request, { params }: { params: Promise<{ hash: string }> }) {
  const { hash } = await params;
  return handle(() => {
    if (!/^0x[0-9a-fA-F]{64}$/.test(hash)) throw new AppError("VALIDATION", "Хэш буруу байна.");
    return service().publicRecord(hash.toLowerCase() as Hex);
  });
}
