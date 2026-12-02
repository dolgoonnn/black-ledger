// Integration test against a deployed BlackLedger (local anvil in practice).
// Run: CHAIN_TEST_ENV=/path/to/env npx vitest run lib/source/chain.int.test.ts
// The env file is what scripts/deploy.mjs writes. Skipped when CHAIN_TEST_ENV is unset.
import { readFileSync } from "node:fs";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { loadChainConfig } from "../chain/config";
import { DEMO_QUALITY } from "../domain/seed";
import { ChainSource, displayId, toLotId } from "./chain";

const envFile = process.env.CHAIN_TEST_ENV;

describe.skipIf(!envFile)("ChainSource on a live node", () => {
  const load = () => {
    for (const line of readFileSync(envFile!, "utf8").split("\n")) {
      const m = line.match(/^([A-Z_]+)=(.*)$/);
      if (m) process.env[m[1]] = m[2];
    }
    process.env.DATA_DIR = mkdtempSync(path.join(tmpdir(), "bl-chain-"));
    return new ChainSource(loadChainConfig());
  };
  const doc = (t: string) => ({ name: `${t}.pdf`, bytes: new TextEncoder().encode(`${t}-${Date.now()}`) });

  it("runs the full demo: LOT-001 paid, LOT-002 held, verify finds the doc", { timeout: 400_000 }, async () => {
    const s = load();
    const seeded = await s.reset();
    expect(seeded.map((l) => [l.id, l.nextStep])).toEqual([
      ["LOT-001", "load"],
      ["LOT-002", "border"],
    ]);

    const weighbridge = doc("weighbridge");
    await s.submitStep("LOT-001", { step: "load", weightT: 6400 }, weighbridge);
    await s.submitStep("LOT-001", { step: "assay", quality: DEMO_QUALITY }, doc("lab"));
    await s.submitStep("LOT-001", { step: "border", weightT: 6392 }, doc("border"));
    const paid = await s.submitStep("LOT-001", { step: "receive", weightT: 6388 }, doc("act"));
    expect(paid.status).toBe("paid");
    expect(paid.settlement).toMatchObject({ valueUsdt: "766560.00", royaltyUsdt: "38328.00", sellerUsdt: "728232.00" });
    expect(paid.settlement?.txHash).toMatch(/^0x/);
    expect(paid.steps.every((st) => st.txHash && st.explorerUrl)).toBe(true);
    expect(paid.steps[1]).toMatchObject({ docName: "weighbridge.pdf", signer: { role: "mine" } });

    const held = await s.submitStep("LOT-002", { step: "border", weightT: 6208 }, doc("border2"));
    expect(held.status).toBe("held");
    expect(held.settlement?.reason).toContain("3%");
    await expect(s.submitStep("LOT-002", { step: "receive", weightT: 6205 })).rejects.toMatchObject({
      code: "STEP_OUT_OF_ORDER",
    });

    const v = await s.verify(weighbridge.bytes);
    expect(v.match).toMatchObject({ lotId: "LOT-001", step: "load", signer: { role: "mine" } });
    expect((await s.verify(new TextEncoder().encode("nope"))).match).toBeNull();

    const rows = await s.royalty();
    expect(rows.map((r) => [r.lotId, r.status, r.royaltyUsdt])).toEqual([
      ["LOT-001", "paid", "38328.00"],
      ["LOT-002", "held", undefined],
    ]);

    // A second reset starts a fresh run; the old lots stay on-chain untouched.
    const again = await s.reset();
    expect(again.map((l) => l.status)).toEqual(["in_progress", "in_progress"]);
  });

  it("round-trips lot ids", () => {
    expect(displayId(toLotId("LOT-001", 7))).toBe("LOT-001");
  });
});
