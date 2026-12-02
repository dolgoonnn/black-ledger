import { handle } from "@/lib/http/respond";
import { getSource } from "@/lib/source";

export const dynamic = "force-dynamic";

export function GET() {
  return handle(() => getSource().listLots());
}
