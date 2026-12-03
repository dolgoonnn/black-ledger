// Black Ledger v2 domain. One user (the exchange's contract-oversight officer) collects the
// documents the MSE coal contract rule already requires for each lot, compares them, decides,
// and seals the decision on a public notary contract. No money moves through this system.

export type Hex = `0x${string}`;

/** The four documents the MSE rule requires per lot, keyed by who issues them. */
export type Slot = "terminal" | "lab" | "customs" | "buyer";
export const SLOTS: readonly Slot[] = ["terminal", "lab", "customs", "buyer"];

/** Where a value came from. Drives how much it is trusted. */
export type Source = "system" | "scale" | "paper";

/** How the fields were read from the uploaded file. */
export type Extraction = "recognized" | "manual";

/** Coal quality on the lab certificate (MNS 6457). */
export interface Quality {
  ash: number; // Ad, % dry basis
  sulfur: number; // St,d, %
  moisture: number; // Mt, % as received
  calorific: number; // Qnet, kcal/kg
  coking: number; // G index
}

/** Quality limits from the lot ad. */
export interface Spec {
  ashMax: number;
  sulfurMax: number;
  moistureMax: number;
  calorificMin: number;
  cokingMin: number;
}

/** Quality price adjustment, if the contract sets one (standard contract §5.6: methodology per contract). */
export interface AdjustmentRule {
  /** Discount in % of lot value per 1 percentage point of ash above ashMax. */
  ashDiscountPerPct: number;
  /** Above ashMax + this many points, the lot is outside the band: re-test, not adjust. */
  ashRejectAbove: number;
}

/** Fixed at the deal (MSE rule §3.1). Changed only by a registered amendment (§3.5). */
export interface LotTerms {
  lotId: string;
  contractNo: string;
  seller: string;
  buyer: string;
  product: string;
  quantityT: number;
  pricePerT: number; // USD per tonne
  toleranceBps: number; // weight tolerance, basis points
  spec: Spec;
  adjustment: AdjustmentRule;
  deliveryPoint: string;
  tradedAt: string; // ISO
}

export interface DocumentRecord {
  slot: Slot;
  fileName: string;
  hash: Hex; // keccak256 of the file bytes
  issuer: string;
  docNo?: string;
  issuedAt?: string;
  source: Source;
  extraction: Extraction;
  weightT?: number;
  quality?: Quality;
  uploadedAt: string;
  uploadedBy: string;
}

export type Action = "release" | "hold" | "retest";

export interface SealProof {
  network: "sepolia" | "mock";
  txHash: Hex;
  explorerUrl?: string;
  blockNumber?: string;
  sealedAt: string;
}

export interface Decision {
  action: Action;
  reason: string;
  note?: string;
  decidedAt: string;
  decidedBy: string;
  recordHash: Hex;
  documents: { slot: Slot; hash: Hex }[];
  seal?: SealProof;
}

export type EventKind = "trade" | "loading" | "document" | "decision" | "seal";

export interface AuditEvent {
  at: string;
  actor: string;
  kind: EventKind;
  text: string;
  ref?: string;
}

export interface Lot {
  terms: LotTerms;
  loadedAt?: string;
  docs: Partial<Record<Slot, DocumentRecord>>;
  decision?: Decision;
  events: AuditEvent[];
}

// ---- reconciliation output ----

export type Severity = "block" | "warn" | "info";

export interface Finding {
  code:
    | "MISSING_DOC"
    | "WEIGHT_MISMATCH"
    | "QUALITY_OUT_OF_BAND"
    | "QUALITY_ADJUST"
    | "QUALITY_OFF_SPEC"
    | "MANUAL_ENTRY";
  severity: Severity;
  slot?: Slot;
  message: string;
}

export interface WeightRow {
  slot: Slot;
  weightT?: number;
  deltaT?: number;
  deltaBps?: number;
  within?: boolean;
  reference: boolean;
}

export interface QualityRow {
  key: keyof Quality;
  value: number;
  limit: number;
  kind: "max" | "min";
  ok: boolean;
}

export type Recommendation = "incomplete" | "release" | "hold" | "retest";

export interface Reconciliation {
  weights: WeightRow[];
  quality: QualityRow[];
  findings: Finding[];
  adjustmentPct: number; // discount from the contract §5.6 band, 0 if none
  recommendation: Recommendation;
  docsReceived: number;
}

export type LotStatus = "awaiting_docs" | "mismatch" | "ready" | "released" | "held" | "retest";

export interface LotView extends Lot {
  status: LotStatus;
  reconciliation: Reconciliation;
  royaltyBaseUsd?: number; // reference only, not a tax assessment
}

export interface LotSummary {
  lotId: string;
  contractNo: string;
  seller: string;
  quantityT: number;
  pricePerT: number;
  status: LotStatus;
  docsReceived: number;
  findings: number;
  loadedAt?: string;
  decidedAt?: string;
}

export interface VerifyResult {
  hash: Hex;
  /** Known to the exchange's records. */
  document?: { lotId: string; slot: Slot; issuer: string; fileName: string; docNo?: string };
  /** Found on the public chain (independent of this server's database). */
  onChain?: { recordHash: Hex; lotId: string; action: Action; sealedAt: string; txHash: Hex; explorerUrl?: string };
}

export interface ApiError {
  error: { code: string; message: string };
}
