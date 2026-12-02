// Shared data contract between the UI and the API.
// Both sides depend on this file. Change it only after agreeing (see docs/ui-brief.md §4).

export type Hex = `0x${string}`;

export type Role = "exchange" | "mine" | "lab" | "border" | "buyer";
export type StepKey = "trade" | "load" | "assay" | "border" | "receive" | "settle";
export type StepStatus = "pending" | "done" | "failed";
export type LotStatus = "in_progress" | "paid" | "held";

export interface Party {
  role: Role;
  name: string;
  address: Hex;
}

export interface QualitySpec {
  ashMax: number; // Ad, %
  sulfurMax: number; // St,d, %
  moistureMax: number; // Mt, %
  calorificMin: number; // Qnet,ar, kcal/kg
  cokingMin: number; // G index
}

export interface QualityResult {
  ash: number;
  sulfur: number;
  moisture: number;
  calorific: number;
  coking: number;
}

export type QualityParam = keyof QualityResult;

export interface QualityCheck {
  param: QualityParam;
  label: string; // "Ad", "St,d", "Mt", "Qnet,ar", "G"
  value: number;
  limit: number;
  kind: "max" | "min";
  pass: boolean;
}

export interface WeightCheck {
  mineT?: number;
  borderT?: number;
  buyerT?: number;
  tolerancePct: number;
  borderDiffPct?: number; // (border - mine) / mine * 100
  buyerDiffPct?: number; // (buyer - border) / border * 100
  pass: boolean | null; // null until there is something to compare
}

export interface Settlement {
  outcome: "paid" | "held";
  reason?: string; // Mongolian sentence, set when held
  failedStep?: StepKey;
  valueUsdt?: string; // decimal string, 2 places
  royaltyUsdt?: string;
  sellerUsdt?: string;
  txHash?: Hex;
}

interface StepBase {
  status: StepStatus;
  signer?: Party; // undefined for "settle" (the contract does it)
  signedAt?: string; // ISO time
  docName?: string;
  docHash?: Hex;
  txHash?: Hex;
  explorerUrl?: string; // undefined in mock mode
}

export type StepRecord =
  | (StepBase & { key: "trade"; data?: { quantityT: number; pricePerTonne: number; spec: QualitySpec } })
  | (StepBase & { key: "load"; data?: { weightT: number } })
  | (StepBase & { key: "assay"; data?: { result: QualityResult; checks: QualityCheck[] } })
  | (StepBase & { key: "border"; data?: { weightT: number } })
  | (StepBase & { key: "receive"; data?: { weightT: number } })
  | (StepBase & { key: "settle"; data?: Settlement });

export interface Lot {
  id: string;
  status: LotStatus;
  quantityT: number;
  pricePerTonne: number; // USDT
  spec: QualitySpec;
  seller: Party;
  buyer: Party;
  nextStep: StepKey | null; // null when finished or held
  nextRole: Role | null;
  steps: StepRecord[]; // always 6, in order
  weights: WeightCheck;
  quality: QualityCheck[]; // empty until the assay is signed
  settlement?: Settlement;
  createdAt: string;
}

export type LotSummary = Pick<Lot, "id" | "status" | "quantityT" | "pricePerTonne" | "nextStep" | "createdAt"> & {
  stepsDone: number; // 0..6
};

export interface RoyaltyRow {
  lotId: string;
  status: LotStatus;
  buyerWeightT?: number;
  valueUsdt?: string;
  royaltyUsdt?: string;
  reason?: string;
  txHash?: Hex;
}

export interface VerifyResult {
  hash: Hex;
  match: null | { lotId: string; step: StepKey; signer: Party; signedAt: string; txHash?: Hex };
}

export type ApiErrorCode = "LOT_NOT_FOUND" | "STEP_OUT_OF_ORDER" | "VALIDATION" | "CHAIN_ERROR";

export interface ApiError {
  error: { code: ApiErrorCode; message: string };
}

export const STEP_ORDER: readonly StepKey[] = ["trade", "load", "assay", "border", "receive", "settle"];

export const STEP_ROLE: Record<StepKey, Role | null> = {
  trade: "exchange",
  load: "mine",
  assay: "lab",
  border: "border",
  receive: "buyer",
  settle: null,
};
