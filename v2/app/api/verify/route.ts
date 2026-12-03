import { handle, readFile } from "@/lib/http/respond";
import { AppError, service } from "@/lib/service";
import type { Hex } from "@/lib/domain/types";

export const dynamic = "force-dynamic";

/** Public. Multipart `file`, or JSON { hash }. The file never leaves the request; only its hash is used. */
export async function POST(req: Request) {
  return handle(async () => {
    if (req.headers.get("content-type")?.includes("application/json")) {
      const body: unknown = await req.json().catch(() => null);
      const hash = typeof body === "object" && body !== null ? (body as Record<string, unknown>).hash : undefined;
      if (typeof hash !== "string" || !/^0x[0-9a-fA-F]{64}$/.test(hash)) throw new AppError("VALIDATION", "Хэш буруу байна.");
      return service().verifyHash(hash.toLowerCase() as Hex);
    }
    const file = await readFile(await req.formData());
    return service().verify(file.bytes);
  });
}
