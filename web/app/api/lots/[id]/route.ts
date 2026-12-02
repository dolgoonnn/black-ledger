import { handle } from "@/lib/http/respond";
import { getSource } from "@/lib/source";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  return handle(() => getSource().getLot(id));
}
