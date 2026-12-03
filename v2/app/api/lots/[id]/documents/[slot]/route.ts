import { num, readFile, str, handle } from "@/lib/http/respond";
import { AppError, service, type ManualFields } from "@/lib/service";
import { SLOTS, type Quality, type Slot } from "@/lib/domain/types";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string; slot: string }> };

function slotOf(s: string): Slot {
  const found = SLOTS.find((x) => x === s);
  if (!found) throw new AppError("VALIDATION", `Тодорхойгүй баримтын төрөл: ${s}`);
  return found;
}

/** Multipart: file, plus optional manual fields (weightT, ash, sulfur, moisture, calorific, coking, issuer, docNo). */
export async function PUT(req: Request, { params }: Ctx) {
  const { id, slot } = await params;
  return handle(async () => {
    const form = await req.formData();
    const s = slotOf(slot);
    const file = await readFile(form);
    const [ash, sulfur, moisture, calorific, coking] = (["ash", "sulfur", "moisture", "calorific", "coking"] as const).map((k) => num(form, k));
    const quality: Quality | undefined =
      ash !== undefined && sulfur !== undefined && moisture !== undefined && calorific !== undefined && coking !== undefined
        ? { ash, sulfur, moisture, calorific, coking }
        : undefined;
    const manual: ManualFields = { weightT: num(form, "weightT"), issuer: str(form, "issuer"), docNo: str(form, "docNo"), quality };
    return service().addDocument(id, s, file, manual);
  });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const { id, slot } = await params;
  return handle(() => service().removeDocument(id, slotOf(slot)));
}
