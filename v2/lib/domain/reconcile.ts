import { QUALITY_LABEL, SLOT_SHORT } from "./labels";
import {
  SLOTS,
  type Finding,
  type Lot,
  type LotStatus,
  type LotSummary,
  type LotView,
  type Quality,
  type QualityRow,
  type Recommendation,
  type Reconciliation,
  type Slot,
  type WeightRow,
} from "./types";

const BPS = 10_000;
const WEIGHT_SLOTS: readonly Slot[] = ["terminal", "customs", "buyer"];

const round = (n: number, d = 3) => Math.round(n * 10 ** d) / 10 ** d;

/**
 * Compare a lot's documents against each other and against the lot terms.
 * Pure: same lot in, same result out. The terminal's weigh-out (MSE rule §7.19) is the reference
 * weight; customs and buyer weights must be within the lot's tolerance of it.
 */
export function reconcile(lot: Lot): Reconciliation {
  const { terms, docs } = lot;
  const findings: Finding[] = [];

  for (const slot of SLOTS) {
    if (!docs[slot]) findings.push({ code: "MISSING_DOC", severity: "block", slot, message: `${SLOT_SHORT[slot]}: баримт ирээгүй` });
    else if (docs[slot]!.extraction === "manual") {
      findings.push({
        code: "MANUAL_ENTRY",
        severity: "warn",
        slot,
        message: `${SLOT_SHORT[slot]}: утгыг гараар оруулсан, эх баримттай тулгаж шалгана уу`,
      });
    }
  }

  // Weights
  const ref = docs.terminal?.weightT;
  const weights: WeightRow[] = WEIGHT_SLOTS.map((slot) => {
    const w = docs[slot]?.weightT;
    if (slot === "terminal") return { slot, weightT: w, reference: true };
    if (w === undefined || ref === undefined) return { slot, weightT: w, reference: false };
    const deltaT = round(w - ref);
    const deltaBps = Math.round(((w - ref) / ref) * BPS);
    const within = Math.abs(deltaBps) <= terms.toleranceBps;
    if (!within) {
      findings.push({
        code: "WEIGHT_MISMATCH",
        severity: "block",
        slot,
        message: `${SLOT_SHORT[slot]}: ${fmtT(Math.abs(deltaT))} т ${deltaT < 0 ? "дутуу" : "илүү"} (${fmtPct(deltaBps / 100)}), хүлцэл ±${fmtPct(terms.toleranceBps / 100)}`,
      });
    }
    return { slot, weightT: w, deltaT, deltaBps, within, reference: false };
  });

  // Quality against the lot ad, with the contract §5.6 price band for ash.
  const q = docs.lab?.quality;
  const quality: QualityRow[] = q ? qualityRows(q, terms.spec) : [];
  let adjustmentPct = 0;
  let outOfBand = false;
  for (const row of quality) {
    if (row.ok) continue;
    const label = QUALITY_LABEL[row.key];
    if (row.key === "ash") {
      const over = round(row.value - row.limit, 2);
      if (over <= terms.adjustment.ashRejectAbove) {
        adjustmentPct = round(over * terms.adjustment.ashDiscountPerPct, 2);
        findings.push({
          code: "QUALITY_ADJUST",
          severity: "info",
          slot: "lab",
          message: `${label.name} ${over} нэгжээр их: гэрээний 5.6-аар үнийг ${fmtPct(adjustmentPct)} бууруулна`,
        });
        continue;
      }
      outOfBand = true;
      findings.push({
        code: "QUALITY_OUT_OF_BAND",
        severity: "block",
        slot: "lab",
        message: `${label.name} ${row.value}${label.unit}: тохируулгын хязгаараас гарсан (${row.limit + terms.adjustment.ashRejectAbove}${label.unit}-аас их)`,
      });
      continue;
    }
    outOfBand = true;
    findings.push({
      code: "QUALITY_OFF_SPEC",
      severity: "block",
      slot: "lab",
      message: `${label.name} ${row.value}${label.unit}: шаардлага ${row.kind === "max" ? "≤" : "≥"} ${row.limit}${label.unit}`,
    });
  }

  const missing = findings.some((f) => f.code === "MISSING_DOC");
  const weightBad = findings.some((f) => f.code === "WEIGHT_MISMATCH");
  const recommendation: Recommendation = weightBad ? "hold" : outOfBand ? "retest" : missing ? "incomplete" : "release";

  return {
    weights,
    quality,
    findings,
    adjustmentPct,
    recommendation,
    docsReceived: SLOTS.filter((s) => docs[s]).length,
  };
}

function qualityRows(q: Quality, spec: Lot["terms"]["spec"]): QualityRow[] {
  return [
    { key: "ash", value: q.ash, limit: spec.ashMax, kind: "max", ok: q.ash <= spec.ashMax },
    { key: "sulfur", value: q.sulfur, limit: spec.sulfurMax, kind: "max", ok: q.sulfur <= spec.sulfurMax },
    { key: "moisture", value: q.moisture, limit: spec.moistureMax, kind: "max", ok: q.moisture <= spec.moistureMax },
    { key: "calorific", value: q.calorific, limit: spec.calorificMin, kind: "min", ok: q.calorific >= spec.calorificMin },
    { key: "coking", value: q.coking, limit: spec.cokingMin, kind: "min", ok: q.coking >= spec.cokingMin },
  ];
}

export function statusOf(lot: Lot, r: Reconciliation): LotStatus {
  if (lot.decision) {
    return lot.decision.action === "release" ? "released" : lot.decision.action === "hold" ? "held" : "retest";
  }
  if (r.findings.some((f) => f.severity === "block" && f.code !== "MISSING_DOC")) return "mismatch";
  if (r.recommendation === "incomplete") return "awaiting_docs";
  return "ready";
}

/**
 * Royalty (АМНАТ) reference base: verified tonnes × MSE price × 5 %, after any contract §5.6 adjustment.
 * A reference for the tax office to check, not an assessment. Uses the lowest verified weight.
 */
export function royaltyBase(lot: Lot, r: Reconciliation): number | undefined {
  const ws = r.weights.map((w) => w.weightT).filter((w): w is number => w !== undefined);
  if (ws.length < 2) return undefined;
  const tonnes = Math.min(...ws);
  const value = tonnes * lot.terms.pricePerT * (1 - r.adjustmentPct / 100);
  return Math.round(value * 0.05 * 100) / 100;
}

export function viewOf(lot: Lot): LotView {
  const reconciliation = reconcile(lot);
  return { ...lot, status: statusOf(lot, reconciliation), reconciliation, royaltyBaseUsd: royaltyBase(lot, reconciliation) };
}

export function summaryOf(v: LotView): LotSummary {
  return {
    lotId: v.terms.lotId,
    contractNo: v.terms.contractNo,
    seller: v.terms.seller,
    quantityT: v.terms.quantityT,
    pricePerT: v.terms.pricePerT,
    status: v.status,
    docsReceived: v.reconciliation.docsReceived,
    findings: v.reconciliation.findings.filter((f) => f.severity !== "info" && f.code !== "MISSING_DOC").length,
    loadedAt: v.loadedAt,
    decidedAt: v.decision?.decidedAt,
  };
}

const fmtT = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 3 });
const fmtPct = (n: number) => `${n.toLocaleString("en-US", { maximumFractionDigits: 2 })}%`;
