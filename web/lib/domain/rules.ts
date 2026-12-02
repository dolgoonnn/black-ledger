// Settlement rules. Pure functions, integer math only.
// Must stay identical to contracts/src/BlackLedger.sol (parity fixtures in rules.test.ts
// and contracts/test/BlackLedger.t.sol use the same numbers).

import type { LotFacts, QualityInt, SpecInt } from "./facts";
import type { LotStatus, StepKey } from "./types";

export const TOLERANCE_BPS = 50; // 0.5 %
export const ROYALTY_BPS = 500; // АМНАТ 5 %
export const BPS = 10_000;

export type HoldCode = "QUALITY" | "WEIGHT_BORDER" | "WEIGHT_BUYER";

export interface Evaluation {
  status: LotStatus;
  failedStep?: StepKey;
  holdCode?: HoldCode;
}

/** |actual - reference| <= 0.5 % of reference. */
export function withinTolerance(actualKg: number, referenceKg: number): boolean {
  return Math.abs(actualKg - referenceKg) * BPS <= TOLERANCE_BPS * referenceKg;
}

/** Signed difference in %, rounded to 2 decimals. Display only. */
export function diffPct(actualKg: number, referenceKg: number): number {
  const raw = ((actualKg - referenceKg) / referenceKg) * 10_000;
  return (Math.sign(raw) * Math.round(Math.abs(raw))) / 100; // half away from zero
}

export type QualityFailure = keyof QualityInt;

export function qualityFailures(spec: SpecInt, q: QualityInt): QualityFailure[] {
  const failed: QualityFailure[] = [];
  if (q.ash > spec.ashMax) failed.push("ash");
  if (q.sulfur > spec.sulfurMax) failed.push("sulfur");
  if (q.moisture > spec.moistureMax) failed.push("moisture");
  if (q.calorific < spec.calorificMin) failed.push("calorific");
  if (q.coking < spec.cokingMin) failed.push("coking");
  return failed;
}

/** First failure in step order wins. A held lot accepts no further steps. */
export function evaluate(f: LotFacts): Evaluation {
  if (f.assay && qualityFailures(f.spec, f.assay.quality).length > 0) {
    return { status: "held", failedStep: "assay", holdCode: "QUALITY" };
  }
  if (f.load && f.border && !withinTolerance(f.border.kg, f.load.kg)) {
    return { status: "held", failedStep: "border", holdCode: "WEIGHT_BORDER" };
  }
  if (f.border && f.receive && !withinTolerance(f.receive.kg, f.border.kg)) {
    return { status: "held", failedStep: "receive", holdCode: "WEIGHT_BUYER" };
  }
  if (f.receive) return { status: "paid" };
  return { status: "in_progress" };
}

export interface Payout {
  escrowMicro: bigint; // funded at trade: contracted quantity x price
  valueMicro: bigint; // delivered (buyer weight, capped at contract quantity) x price
  royaltyMicro: bigint;
  sellerMicro: bigint;
  refundMicro: bigint; // back to the buyer side
}

export function escrowMicro(quantityKg: number, priceMicroPerT: bigint): bigint {
  return (BigInt(quantityKg) * priceMicroPerT) / 1000n;
}

export function payout(quantityKg: number, priceMicroPerT: bigint, buyerKg: number): Payout {
  const escrow = escrowMicro(quantityKg, priceMicroPerT);
  const deliveredKg = Math.min(buyerKg, quantityKg);
  const value = (BigInt(deliveredKg) * priceMicroPerT) / 1000n;
  const royalty = (value * BigInt(ROYALTY_BPS)) / BigInt(BPS);
  return {
    escrowMicro: escrow,
    valueMicro: value,
    royaltyMicro: royalty,
    sellerMicro: value - royalty,
    refundMicro: escrow - value,
  };
}
