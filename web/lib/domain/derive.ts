// LotFacts → the Lot / LotSummary / RoyaltyRow views the UI renders.
// The UI never re-computes pass/fail or money; it all comes from here.

import {
  formatMicro,
  kgToTonnes,
  qualityFromInt,
  specFromInt,
  type LotFacts,
  type StepFact,
} from "./facts";
import { diffPct, evaluate, payout, qualityFailures, TOLERANCE_BPS, withinTolerance, type Evaluation } from "./rules";
import {
  STEP_ORDER,
  STEP_ROLE,
  type Hex,
  type Lot,
  type LotSummary,
  type QualityCheck,
  type RoyaltyRow,
  type Settlement,
  type StepKey,
  type StepRecord,
  type StepStatus,
  type WeightCheck,
} from "./types";

export const TOLERANCE_PCT = TOLERANCE_BPS / 100;

const QUALITY_LABEL = { ash: "Ad", sulfur: "St,d", moisture: "Mt", calorific: "Qnet,ar", coking: "G" } as const;

const fmtPct = (v: number) => `${Math.abs(v).toLocaleString("en-US", { maximumFractionDigits: 2 })}%`;

export type ExplorerTxUrl = (tx: Hex) => string | undefined;
const noExplorer: ExplorerTxUrl = () => undefined;

export function qualityChecks(f: LotFacts): QualityCheck[] {
  if (!f.assay) return [];
  const spec = specFromInt(f.spec);
  const q = qualityFromInt(f.assay.quality);
  const failed = new Set(qualityFailures(f.spec, f.assay.quality));
  const row = (param: QualityCheck["param"], limit: number, kind: QualityCheck["kind"]): QualityCheck => ({
    param,
    label: QUALITY_LABEL[param],
    value: q[param],
    limit,
    kind,
    pass: !failed.has(param),
  });
  return [
    row("ash", spec.ashMax, "max"),
    row("sulfur", spec.sulfurMax, "max"),
    row("moisture", spec.moistureMax, "max"),
    row("calorific", spec.calorificMin, "min"),
    row("coking", spec.cokingMin, "min"),
  ];
}

export function weightCheck(f: LotFacts): WeightCheck {
  const w: WeightCheck = { tolerancePct: TOLERANCE_PCT, pass: null };
  if (f.load) w.mineT = kgToTonnes(f.load.kg);
  if (f.border) w.borderT = kgToTonnes(f.border.kg);
  if (f.receive) w.buyerT = kgToTonnes(f.receive.kg);
  if (f.load && f.border) {
    w.borderDiffPct = diffPct(f.border.kg, f.load.kg);
    w.pass = withinTolerance(f.border.kg, f.load.kg);
  }
  if (f.border && f.receive) {
    w.buyerDiffPct = diffPct(f.receive.kg, f.border.kg);
    w.pass = (w.pass ?? true) && withinTolerance(f.receive.kg, f.border.kg);
  }
  return w;
}

function holdReason(f: LotFacts, ev: Evaluation): string | undefined {
  switch (ev.holdCode) {
    case "QUALITY": {
      const failed = qualityChecks(f)
        .filter((c) => !c.pass)
        .map((c) => `${c.label} ${c.value} (${c.kind === "max" ? "дээд" : "доод"} хязгаар ${c.limit})`);
      return `Чанар шаардлага хангаагүй: ${failed.join(", ")}. Төлбөр зогссон.`;
    }
    case "WEIGHT_BORDER":
      return `Хилийн жин уурхайн жингээс ${fmtPct(diffPct(f.border!.kg, f.load!.kg))} зөрсөн (хязгаар ${TOLERANCE_PCT}%). Төлбөр зогссон.`;
    case "WEIGHT_BUYER":
      return `Худалдан авагчийн жин хилийн жингээс ${fmtPct(diffPct(f.receive!.kg, f.border!.kg))} зөрсөн (хязгаар ${TOLERANCE_PCT}%). Төлбөр зогссон.`;
    default:
      return undefined;
  }
}

export function settlement(f: LotFacts, ev: Evaluation = evaluate(f)): Settlement | undefined {
  if (ev.status === "held") {
    return { outcome: "held", reason: holdReason(f, ev), failedStep: ev.failedStep, txHash: f.settleTxHash };
  }
  if (ev.status === "paid" && f.receive) {
    const p = payout(f.quantityKg, f.priceMicroPerT, f.receive.kg);
    return {
      outcome: "paid",
      valueUsdt: formatMicro(p.valueMicro),
      royaltyUsdt: formatMicro(p.royaltyMicro),
      sellerUsdt: formatMicro(p.sellerMicro),
      txHash: f.settleTxHash,
    };
  }
  return undefined;
}

function base(fact: StepFact | undefined, status: StepStatus, explorer: ExplorerTxUrl) {
  if (!fact) return { status };
  return {
    status,
    signer: fact.signer,
    signedAt: fact.signedAt,
    docName: fact.docName,
    docHash: fact.docHash,
    txHash: fact.txHash,
    explorerUrl: fact.txHash ? explorer(fact.txHash) : undefined,
  };
}

export function nextStep(f: LotFacts, ev: Evaluation = evaluate(f)): Exclude<StepKey, "settle"> | null {
  if (ev.status !== "in_progress") return null;
  if (!f.trade) return "trade";
  if (!f.load) return "load";
  if (!f.assay) return "assay";
  if (!f.border) return "border";
  if (!f.receive) return "receive";
  return null;
}

export function deriveLot(f: LotFacts, explorer: ExplorerTxUrl = noExplorer): Lot {
  const ev = evaluate(f);
  const st = (key: StepKey, done: boolean): StepStatus =>
    ev.failedStep === key ? "failed" : done ? "done" : "pending";
  const settle = settlement(f, ev);
  const quality = qualityChecks(f);
  const spec = specFromInt(f.spec);

  const steps: StepRecord[] = [
    {
      key: "trade",
      ...base(f.trade, st("trade", !!f.trade), explorer),
      data: f.trade
        ? { quantityT: kgToTonnes(f.quantityKg), pricePerTonne: Number(formatMicro(f.priceMicroPerT)), spec }
        : undefined,
    },
    { key: "load", ...base(f.load, st("load", !!f.load), explorer), data: f.load ? { weightT: kgToTonnes(f.load.kg) } : undefined },
    {
      key: "assay",
      ...base(f.assay, st("assay", !!f.assay), explorer),
      data: f.assay ? { result: qualityFromInt(f.assay.quality), checks: quality } : undefined,
    },
    { key: "border", ...base(f.border, st("border", !!f.border), explorer), data: f.border ? { weightT: kgToTonnes(f.border.kg) } : undefined },
    { key: "receive", ...base(f.receive, st("receive", !!f.receive), explorer), data: f.receive ? { weightT: kgToTonnes(f.receive.kg) } : undefined },
    {
      key: "settle",
      status: ev.status === "paid" ? "done" : ev.status === "held" ? "failed" : "pending",
      txHash: f.settleTxHash,
      explorerUrl: f.settleTxHash ? explorer(f.settleTxHash) : undefined,
      data: settle,
    },
  ];

  const next = nextStep(f, ev);
  return {
    id: f.id,
    status: ev.status,
    quantityT: kgToTonnes(f.quantityKg),
    pricePerTonne: Number(formatMicro(f.priceMicroPerT)),
    spec,
    seller: f.seller,
    buyer: f.buyer,
    nextStep: next,
    nextRole: next ? STEP_ROLE[next] : null,
    steps,
    weights: weightCheck(f),
    quality,
    settlement: settle,
    createdAt: f.createdAt,
  };
}

export function summarize(lot: Lot): LotSummary {
  return {
    id: lot.id,
    status: lot.status,
    quantityT: lot.quantityT,
    pricePerTonne: lot.pricePerTonne,
    nextStep: lot.nextStep,
    createdAt: lot.createdAt,
    stepsDone: lot.steps.filter((s) => s.status !== "pending").length,
  };
}

export function royaltyRow(lot: Lot): RoyaltyRow {
  const s = lot.settlement;
  return {
    lotId: lot.id,
    status: lot.status,
    buyerWeightT: lot.weights.buyerT,
    valueUsdt: s?.outcome === "paid" ? s.valueUsdt : undefined,
    royaltyUsdt: s?.outcome === "paid" ? s.royaltyUsdt : undefined,
    reason: s?.outcome === "held" ? s.reason : undefined,
    txHash: s?.txHash,
  };
}

export { STEP_ORDER };
