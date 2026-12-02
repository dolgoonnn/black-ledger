import { handle, readDocument } from "@/lib/http/respond";
import { getSource, LedgerError } from "@/lib/source";
import { parseStepInput } from "@/lib/source/validate";

export const dynamic = "force-dynamic";
export const maxDuration = 60; // chain mode waits for the block

export async function POST(req: Request, ctx: { params: Promise<{ id: string; step: string }> }) {
  const { id, step } = await ctx.params;
  return handle(async () => {
    let form: FormData;
    try {
      form = await req.formData();
    } catch {
      throw new LedgerError("VALIDATION", "multipart/form-data хүлээж байна.");
    }
    const input = parseStepInput(step, form);
    const doc = await readDocument(form);
    return getSource().submitStep(id, input, doc);
  });
}
