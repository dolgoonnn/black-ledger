import { json } from "@/lib/http/respond";
import { recentComexLots } from "@/lib/comex/client";

export const dynamic = "force-dynamic";

/** GET /api/comex?days=10 — public MSE trading reports, parsed. Upstream pages are cached 15 min. */
export async function GET(req: Request) {
  const raw = Number(new URL(req.url).searchParams.get("days") ?? 10);
  const days = Number.isInteger(raw) ? Math.min(Math.max(raw, 1), 30) : 10;
  return json(await recentComexLots(days));
}
