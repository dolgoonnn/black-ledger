import { describe, expect, it } from "vitest";
import { diffPct, escrowMicro, payout, qualityFailures, withinTolerance } from "./rules";
import { formatMicro, qualityToInt, specToInt } from "./facts";
import { DEMO_QUALITY, DEMO_SPEC } from "./seed";

// Parity fixtures: the same numbers are asserted in contracts/test/BlackLedger.t.sol.
describe("weight tolerance (0.5 %)", () => {
  it("LOT-001 border and buyer weights pass", () => {
    expect(withinTolerance(6_392_000, 6_400_000)).toBe(true);
    expect(withinTolerance(6_388_000, 6_392_000)).toBe(true);
  });
  it("LOT-002 border weight fails (-3 %)", () => {
    expect(withinTolerance(6_208_000, 6_400_000)).toBe(false);
    expect(diffPct(6_208_000, 6_400_000)).toBe(-3);
  });
  it("is inclusive at exactly 0.5 %", () => {
    expect(withinTolerance(6_368_000, 6_400_000)).toBe(true); // -0.5 %
    expect(withinTolerance(6_367_999, 6_400_000)).toBe(false);
    expect(withinTolerance(6_432_000, 6_400_000)).toBe(true); // +0.5 %
    expect(withinTolerance(6_432_001, 6_400_000)).toBe(false);
  });
});

describe("quality vs spec", () => {
  const spec = specToInt(DEMO_SPEC);
  it("demo assay passes", () => {
    expect(qualityFailures(spec, qualityToInt(DEMO_QUALITY))).toEqual([]);
  });
  it("max limits are inclusive, above fails", () => {
    expect(qualityFailures(spec, qualityToInt({ ...DEMO_QUALITY, ash: 9 }))).toEqual([]);
    expect(qualityFailures(spec, qualityToInt({ ...DEMO_QUALITY, ash: 9.01 }))).toEqual(["ash"]);
  });
  it("min limits are inclusive, below fails", () => {
    expect(qualityFailures(spec, qualityToInt({ ...DEMO_QUALITY, calorific: 5833 }))).toEqual([]);
    expect(qualityFailures(spec, qualityToInt({ ...DEMO_QUALITY, calorific: 5832, coking: 74 }))).toEqual([
      "calorific",
      "coking",
    ]);
  });
  it("float inputs round to x100 integers without drift", () => {
    expect(qualityToInt({ ...DEMO_QUALITY, sulfur: 0.29 }).sulfur).toBe(29);
  });
});

describe("payout", () => {
  const price = 120_000_000n; // 120 USDT/t
  it("LOT-001: value on buyer weight, 5 % royalty, refund the rest", () => {
    const p = payout(6_400_000, price, 6_388_000);
    expect(formatMicro(p.escrowMicro)).toBe("768000.00");
    expect(formatMicro(p.valueMicro)).toBe("766560.00");
    expect(formatMicro(p.royaltyMicro)).toBe("38328.00");
    expect(formatMicro(p.sellerMicro)).toBe("728232.00");
    expect(formatMicro(p.refundMicro)).toBe("1440.00");
    expect(p.royaltyMicro + p.sellerMicro + p.refundMicro).toBe(p.escrowMicro);
  });
  it("caps value at the contracted quantity", () => {
    const p = payout(6_400_000, price, 6_420_000);
    expect(p.valueMicro).toBe(escrowMicro(6_400_000, price));
    expect(p.refundMicro).toBe(0n);
  });
  it("conserves every micro-USDT with awkward numbers", () => {
    const p = payout(6_400_000, 117_333_333n, 6_391_237);
    expect(p.royaltyMicro + p.sellerMicro + p.refundMicro).toBe(p.escrowMicro);
  });
});

describe("formatMicro", () => {
  it("truncates to cents", () => {
    expect(formatMicro(1_999_999n)).toBe("1.99");
    expect(formatMicro(5n)).toBe("0.00");
    expect(formatMicro(-1_500_000n)).toBe("-1.50");
  });
});
