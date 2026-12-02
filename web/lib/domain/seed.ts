// The two demo lots (docs/ui-brief.md §1 and §5).
// Spec numbers come from a real exchange coal ad format: G>75, Ad<9, St,d<0.9, Mt<8, Qnet,ar≥5833.

import type { StepInput } from "../source/types";
import type { QualityResult, QualitySpec } from "./types";

export const DEMO_SPEC: QualitySpec = {
  ashMax: 9,
  sulfurMax: 0.9,
  moistureMax: 8,
  calorificMin: 5833,
  cokingMin: 75,
};

export const DEMO_QUALITY: QualityResult = { ash: 8.6, sulfur: 0.62, moisture: 6.9, calorific: 6120, coking: 82 };

export const DEMO_QUANTITY_T = 6400;
export const DEMO_PRICE_PER_T = 120; // USDT

export interface DemoScript {
  id: string;
  mineT: number;
  borderT: number;
  buyerT: number;
  /** Last step already recorded right after a reset. */
  seededThrough: "trade" | "assay" | "border";
}

export const DEMO_LOTS: readonly DemoScript[] = [
  // Pre-recorded through the border so the live demo is two clicks (~15 s each on Sepolia):
  // LOT-001 receive → paid, then LOT-002 border → held.
  { id: "LOT-001", mineT: 6400, borderT: 6392, buyerT: 6388, seededThrough: "border" },
  { id: "LOT-002", mineT: 6400, borderT: 6208, buyerT: 6205, seededThrough: "assay" },
];

export interface SeedStep {
  input: StepInput;
  docKey: string; // stable suffix for the synthetic document hash
  docName: string; // display name, prefixed with the lot id
}

/** Steps recorded after the trade when a lot is (re)seeded, in order. */
export function seedSteps(d: DemoScript): SeedStep[] {
  if (d.seededThrough === "trade") return [];
  const steps: SeedStep[] = [
    { input: { step: "load", weightT: d.mineT }, docKey: "mine-weighbridge", docName: `${d.id}-уурхайн-жин.pdf` },
    { input: { step: "assay", quality: DEMO_QUALITY }, docKey: "lab-certificate", docName: `${d.id}-шинжилгээ.pdf` },
  ];
  if (d.seededThrough === "border") {
    steps.push({
      input: { step: "border", weightT: d.borderT },
      docKey: "border-weighbridge",
      docName: `${d.id}-хилийн-жин.pdf`,
    });
  }
  return steps;
}
