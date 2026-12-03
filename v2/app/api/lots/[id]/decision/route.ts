import { handle } from "@/lib/http/respond";
import { AppError, service } from "@/lib/service";
import type { Action } from "@/lib/domain/types";

export const dynamic = "force-dynamic";
export const maxDuration = 60; // chain mode waits for the seal receipt

const ACTIONS: readonly Action[] = ["release", "hold", "retest"];

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return handle(async () => {
    const body: unknown = await req.json().catch(() => null);
    if (typeof body !== "object" || body === null) throw new AppError("VALIDATION", "JSON бие хүлээж байна.");
    const { action, reason, note } = body as Record<string, unknown>;
    const a = ACTIONS.find((x) => x === action);
    if (!a) throw new AppError("VALIDATION", "Шийдвэрийн төрөл буруу.");
    if (typeof reason !== "string") throw new AppError("VALIDATION", "Шалтгаанаа сонгоно уу.");
    return service().decide(id, a, reason, typeof note === "string" ? note : undefined);
  });
}
