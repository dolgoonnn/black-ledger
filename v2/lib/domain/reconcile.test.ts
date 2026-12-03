import { describe, expect, it } from "vitest";
import { reconcile, royaltyBase, statusOf, viewOf } from "./reconcile";
import { buildRecord, recordHash } from "./record";
import { seedLots } from "./seed";
import type { Lot } from "./types";

const NOW = new Date("2026-12-03T04:00:00Z");
const lot = (id: string): Lot => structuredClone(seedLots(NOW).find((l) => l.terms.lotId === id)!);

describe("reconcile", () => {
  it("all four documents within tolerance → release", () => {
    const r = reconcile(lot("CO-26-1184"));
    expect(r.docsReceived).toBe(4);
    expect(r.recommendation).toBe("release");
    expect(r.findings.filter((f) => f.severity === "block")).toHaveLength(0);
    const customs = r.weights.find((w) => w.slot === "customs")!;
    expect(customs.deltaT).toBeCloseTo(-7.6, 3);
    expect(customs.within).toBe(true);
  });

  it("empty lot → incomplete with four missing documents", () => {
    const r = reconcile(lot("CO-26-1187"));
    expect(r.recommendation).toBe("incomplete");
    expect(r.findings.filter((f) => f.code === "MISSING_DOC")).toHaveLength(4);
  });

  it("customs 3% short of terminal → hold, even with documents missing", () => {
    const l = lot("CO-26-1187");
    l.docs.terminal = { ...lot("CO-26-1184").docs.terminal!, weightT: 6400 };
    l.docs.customs = { ...lot("CO-26-1184").docs.customs!, weightT: 6208 };
    const r = reconcile(l);
    const row = r.weights.find((w) => w.slot === "customs")!;
    expect(row.deltaBps).toBe(-300);
    expect(row.within).toBe(false);
    expect(r.recommendation).toBe("hold");
    expect(statusOf(l, r)).toBe("mismatch");
  });

  it("tolerance boundary: exactly 50 bps is within, 51 is not", () => {
    const l = lot("CO-26-1184");
    l.docs.customs!.weightT = 6400 * (1 - 0.005);
    expect(reconcile(l).weights.find((w) => w.slot === "customs")!.within).toBe(true);
    l.docs.customs!.weightT = 6400 * (1 - 0.0051);
    expect(reconcile(l).weights.find((w) => w.slot === "customs")!.within).toBe(false);
  });

  it("ash inside the contract §5.6 band → price discount, still release", () => {
    const r = reconcile(lot("CO-26-1192")); // ash 11.2 vs max 10.5 → 0.7 over × 1.5
    expect(r.adjustmentPct).toBeCloseTo(1.05, 2);
    expect(r.findings.some((f) => f.code === "QUALITY_ADJUST")).toBe(true);
    expect(r.recommendation).toBe("release");
  });

  it("ash beyond the band → retest", () => {
    const l = lot("CO-26-1192");
    l.docs.lab!.quality = { ...l.docs.lab!.quality!, ash: 11.8 };
    const r = reconcile(l);
    expect(r.recommendation).toBe("retest");
    expect(r.findings.some((f) => f.code === "QUALITY_OUT_OF_BAND")).toBe(true);
  });

  it("other off-spec parameters → retest", () => {
    const l = lot("CO-26-1184");
    l.docs.lab!.quality = { ...l.docs.lab!.quality!, calorific: 6800 };
    expect(reconcile(l).recommendation).toBe("retest");
  });

  it("weight mismatch outranks quality problems", () => {
    const l = lot("CO-26-1184");
    l.docs.lab!.quality = { ...l.docs.lab!.quality!, calorific: 6800 };
    l.docs.buyer!.weightT = 6000;
    expect(reconcile(l).recommendation).toBe("hold");
  });

  it("manual entry is flagged as a warning, not a block", () => {
    const l = lot("CO-26-1184");
    l.docs.customs!.extraction = "manual";
    const r = reconcile(l);
    expect(r.findings.find((f) => f.code === "MANUAL_ENTRY")?.severity).toBe("warn");
    expect(r.recommendation).toBe("release");
  });
});

describe("royalty reference base", () => {
  it("uses the lowest verified weight × price × 5%, after adjustment", () => {
    const l = lot("CO-26-1192");
    const v = viewOf(l);
    const expected = 6395.0 * 124.9 * (1 - 1.05 / 100) * 0.05;
    expect(royaltyBase(l, v.reconciliation)).toBeCloseTo(expected, 1);
  });

  it("needs at least two weights", () => {
    expect(viewOf(lot("CO-26-1187")).royaltyBaseUsd).toBeUndefined();
  });
});

describe("record hash", () => {
  it("is deterministic and changes with any fact", () => {
    const l = lot("CO-26-1184");
    const a = recordHash(buildRecord(l, "release", "ok", "2026-12-03T04:00:00.000Z"));
    expect(recordHash(buildRecord(l, "release", "ok", "2026-12-03T04:00:00.000Z"))).toBe(a);
    expect(recordHash(buildRecord(l, "hold", "ok", "2026-12-03T04:00:00.000Z"))).not.toBe(a);
    l.docs.buyer!.weightT = 6388.2;
    expect(recordHash(buildRecord(l, "release", "ok", "2026-12-03T04:00:00.000Z"))).not.toBe(a);
  });
});
