import { json } from "@/lib/http/respond";
import { service } from "@/lib/service";

export const dynamic = "force-dynamic";

export function GET() {
  return json({ ok: true, notary: service().notary.network });
}
