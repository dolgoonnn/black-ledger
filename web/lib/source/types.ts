import type { ApiErrorCode, Lot, LotSummary, QualityResult, RoyaltyRow, VerifyResult } from "../domain/types";

export type StepInput =
  | { step: "load"; weightT: number }
  | { step: "assay"; quality: QualityResult }
  | { step: "border"; weightT: number }
  | { step: "receive"; weightT: number };

export interface DocumentUpload {
  name: string;
  bytes: Uint8Array;
}

export interface LedgerSource {
  listLots(): Promise<LotSummary[]>;
  getLot(id: string): Promise<Lot>;
  submitStep(id: string, input: StepInput, doc?: DocumentUpload): Promise<Lot>;
  royalty(): Promise<
    RoyaltyRow[]
  >;
  verify(bytes: Uint8Array): Promise<VerifyResult>;
  reset(): Promise<LotSummary[]>;
}

export const ERROR_STATUS: Record<ApiErrorCode, number> = {
  LOT_NOT_FOUND: 404,
  STEP_OUT_OF_ORDER: 409,
  VALIDATION: 400,
  CHAIN_ERROR: 502,
};

export class LedgerError extends Error {
  constructor(
    readonly code: ApiErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "LedgerError";
  }
  get status(): number {
    return ERROR_STATUS[this.code];
  }
}

/**
 * Next bundles each route separately, and the source singleton lives on globalThis,
 * so an error thrown by it may come from another copy of this class. Check by shape.
 */
export function isLedgerError(err: unknown): err is LedgerError {
  if (!(err instanceof Error) || err.name !== "LedgerError") return false;
  const code: unknown = (err as Error & { code?: unknown }).code;
  return typeof code === "string" && Object.hasOwn(ERROR_STATUS, code);
}
