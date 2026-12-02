import { json } from "@/lib/http/respond";

export const dynamic = "force-dynamic";

// Non-secret runtime info, to check what a deployment is actually wired to.
export function GET() {
  const source = process.env.DATA_SOURCE ?? "mock";
  return json({
    source,
    chainId: source === "chain" ? Number(process.env.CHAIN_ID) : null,
    ledger: source === "chain" ? (process.env.LEDGER_ADDRESS ?? null) : null,
    resetProtected: Boolean(process.env.DEMO_ADMIN_TOKEN),
    envKeys: ["RPC_URL", "RELAYER_PRIVATE_KEY", "ROLE_KEY_BUYER", "DEPLOY_BLOCK"].filter((k) => !!process.env[k]),
  });
}
