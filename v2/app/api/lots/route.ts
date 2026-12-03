import { handle } from "@/lib/http/respond";
import { service } from "@/lib/service";

export const dynamic = "force-dynamic";

export function GET() {
  return handle(() => service().listLots());
}
