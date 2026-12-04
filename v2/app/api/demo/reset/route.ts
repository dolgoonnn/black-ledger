import { handle } from "@/lib/http/respond";
import { AppError, service } from "@/lib/service";

export const dynamic = "force-dynamic";

/** Reset the demo data. Requires DEMO_ADMIN_TOKEN when set. Chain seals stay on chain. */
export async function POST(req: Request) {
  return handle(async () => {
    const token = process.env.DEMO_ADMIN_TOKEN;
    if (token && req.headers.get("x-demo-token") !== token) throw new AppError("VALIDATION", "Demo token буруу.");
    await service().reset();
    return { ok: true };
  });
}
