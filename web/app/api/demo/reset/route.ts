import { timingSafeEqual } from "node:crypto";
import { fail, handle } from "@/lib/http/respond";
import { getSource, LedgerError } from "@/lib/source";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

// On a public deployment anyone could reset the demo right before the pitch.
// When DEMO_ADMIN_TOKEN is set, reset needs it in the `x-demo-token` header.
function authorized(req: Request): boolean {
  const expected = process.env.DEMO_ADMIN_TOKEN;
  if (!expected) return true;
  const got = req.headers.get("x-demo-token") ?? "";
  const a = Buffer.from(got);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function POST(req: Request) {
  if (!authorized(req)) return fail(new LedgerError("VALIDATION", "Reset хийх эрхгүй."));
  return handle(() => getSource().reset());
}
