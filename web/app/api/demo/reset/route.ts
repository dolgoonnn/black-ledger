import { handle } from "@/lib/http/respond";
import { getSource } from "@/lib/source";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

export function POST() {
  return handle(() => getSource().reset());
}
