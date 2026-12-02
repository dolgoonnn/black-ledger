import { describe, expect, it } from "vitest";
import { MockSource } from "./mock";
import { LedgerError } from "./types";
import { parseStepInput } from "./validate";
import { DEMO_LOTS, DEMO_QUALITY } from "../domain/seed";

const doc = (text: string) => ({ name: `${text}.pdf`, bytes: new TextEncoder().encode(text) });
const now = () => new Date("2026-12-03T05:00:00Z");
const fresh = () => new MockSource({ delayMs: 0, now });
// LOT-001 starting right after the trade, to exercise every submit path.
const fromTrade = () =>
  new MockSource({ delayMs: 0, now, lots: [{ ...DEMO_LOTS[0], seededThrough: "trade" }, DEMO_LOTS[1]] });

async function expectCode(p: Promise<unknown>, code: string) {
  await expect(p).rejects.toBeInstanceOf(LedgerError);
  await expect(p).rejects.toMatchObject({ code });
}

describe("seed", () => {
  it("matches the brief: LOT-001 waits at receive, LOT-002 at border", async () => {
    const s = fresh();
    const lots = await s.listLots();
    expect(lots.map((l) => [l.id, l.status, l.nextStep, l.stepsDone])).toEqual([
      ["LOT-001", "in_progress", "receive", 4],
      ["LOT-002", "in_progress", "border", 3],
    ]);
    const l2 = await s.getLot("LOT-002");
    expect(l2.steps).toHaveLength(6);
    expect(l2.quality.every((c) => c.pass)).toBe(true);
    expect(l2.nextRole).toBe("border");
  });
});

describe("LOT-001 happy path", () => {
  it("live demo: one submit from the seed ends in paid", async () => {
    const s = fresh();
    const lot = await s.submitStep("LOT-001", { step: "receive", weightT: 6388 }, doc("act"));
    expect(lot.status).toBe("paid");
    expect(lot.weights).toMatchObject({ mineT: 6400, borderT: 6392, buyerT: 6388, pass: true });
    expect(lot.settlement?.royaltyUsdt).toBe("38328.00");
  });

  it("4 submits from the trade end in paid with royalty", async () => {
    const s = fromTrade();
    await s.submitStep("LOT-001", { step: "load", weightT: 6400 }, doc("mine"));
    await s.submitStep("LOT-001", { step: "assay", quality: DEMO_QUALITY }, doc("lab"));
    let lot = await s.submitStep("LOT-001", { step: "border", weightT: 6392 }, doc("border"));
    expect(lot.status).toBe("in_progress");
    expect(lot.weights).toMatchObject({ mineT: 6400, borderT: 6392, borderDiffPct: -0.13, pass: true });
    lot = await s.submitStep("LOT-001", { step: "receive", weightT: 6388 }, doc("act"));
    expect(lot.status).toBe("paid");
    expect(lot.nextStep).toBeNull();
    expect(lot.settlement).toMatchObject({
      outcome: "paid",
      valueUsdt: "766560.00",
      royaltyUsdt: "38328.00",
      sellerUsdt: "728232.00",
    });
    expect(lot.steps.map((st) => st.status)).toEqual(["done", "done", "done", "done", "done", "done"]);
    expect(lot.steps[2].signer?.role).toBe("lab");
    const rows = await s.royalty();
    expect(rows[0]).toMatchObject({ lotId: "LOT-001", royaltyUsdt: "38328.00", buyerWeightT: 6388 });
  });
});

describe("LOT-002 border mismatch", () => {
  it("holds immediately on the border weight", async () => {
    const s = fresh();
    const lot = await s.submitStep("LOT-002", { step: "border", weightT: 6208 }, doc("border2"));
    expect(lot.status).toBe("held");
    expect(lot.nextStep).toBeNull();
    expect(lot.weights.pass).toBe(false);
    expect(lot.settlement?.failedStep).toBe("border");
    expect(lot.settlement?.reason).toBe("Хилийн жин уурхайн жингээс 3% зөрсөн (хязгаар 0.5%). Төлбөр зогссон.");
    expect(lot.steps.find((x) => x.key === "border")?.status).toBe("failed");
    expect(lot.steps.find((x) => x.key === "settle")?.status).toBe("failed");
    await expectCode(s.submitStep("LOT-002", { step: "receive", weightT: 6205 }), "STEP_OUT_OF_ORDER");
    const rows = await s.royalty();
    expect(rows[1].royaltyUsdt).toBeUndefined();
    expect(rows[1].reason).toContain("3%");
  });
});

describe("errors and guards", () => {
  it("rejects out-of-order steps and unknown lots", async () => {
    const s = fromTrade();
    await expectCode(s.submitStep("LOT-001", { step: "border", weightT: 6400 }), "STEP_OUT_OF_ORDER");
    await expectCode(s.getLot("LOT-999"), "LOT_NOT_FOUND");
  });
  it("holds on a failed assay", async () => {
    const s = fromTrade();
    await s.submitStep("LOT-001", { step: "load", weightT: 6400 });
    const lot = await s.submitStep("LOT-001", { step: "assay", quality: { ...DEMO_QUALITY, ash: 9.4 } });
    expect(lot.status).toBe("held");
    expect(lot.settlement?.reason).toContain("Ad 9.4");
  });
  it("rejects invalid numbers", async () => {
    const s = fromTrade();
    await expectCode(s.submitStep("LOT-001", { step: "load", weightT: -1 }), "VALIDATION");
  });
});

describe("verify", () => {
  it("finds a signed document and misses an unknown one", async () => {
    const s = fromTrade();
    await s.submitStep("LOT-001", { step: "load", weightT: 6400 }, doc("weighbridge"));
    const hit = await s.verify(new TextEncoder().encode("weighbridge"));
    expect(hit.match).toMatchObject({ lotId: "LOT-001", step: "load", signer: { role: "mine" } });
    const miss = await s.verify(new TextEncoder().encode("forged"));
    expect(miss.match).toBeNull();
  });
});

describe("reset", () => {
  it("restores the seed", async () => {
    const s = fresh();
    await s.submitStep("LOT-002", { step: "border", weightT: 6208 });
    const lots = await s.reset();
    expect(lots[1]).toMatchObject({ status: "in_progress", nextStep: "border" });
  });
});

describe("parseStepInput", () => {
  const form = (o: Record<string, string>) => {
    const f = new FormData();
    Object.entries(o).forEach(([k, v]) => f.set(k, v));
    return f;
  };
  it("parses weights with thousands separators", () => {
    expect(parseStepInput("border", form({ weightT: "6,208" }))).toEqual({ step: "border", weightT: 6208 });
  });
  it("rejects trade/settle/unknown and missing fields", () => {
    expect(() => parseStepInput("settle", form({}))).toThrow(LedgerError);
    expect(() => parseStepInput("trade", form({}))).toThrow(LedgerError);
    expect(() => parseStepInput("xyz", form({}))).toThrow(LedgerError);
    expect(() => parseStepInput("assay", form({ ash: "8" }))).toThrow(/sulfur/);
  });
});
