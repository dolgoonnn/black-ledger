// The two demo lots (docs/ui-brief.md §1 and §5).
// Spec numbers come from a real exchange coal ad format: G>75, Ad<9, St,d<0.9, Mt<8, Qnet,ar≥5833.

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
  /** Steps already recorded right after a reset. */
  seededThrough: "trade" | "assay";
}

export const DEMO_LOTS: readonly DemoScript[] = [
  { id: "LOT-001", mineT: 6400, borderT: 6392, buyerT: 6388, seededThrough: "trade" },
  { id: "LOT-002", mineT: 6400, borderT: 6208, buyerT: 6205, seededThrough: "assay" },
];
