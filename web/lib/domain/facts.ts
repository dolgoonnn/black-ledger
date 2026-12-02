// Raw lot facts: what is actually recorded (on-chain, or in memory in mock mode).
// Everything the UI sees is derived from these by derive.ts.
// Integer encoding matches contracts/src/BlackLedger.sol exactly:
//   weights in kg, money in micro-USDT (6 decimals), percentages x100.

import type { Hex, Party, QualityResult, QualitySpec, StepKey } from "./types";

export interface SpecInt {
  ashMax: number; // % x100
  sulfurMax: number; // % x100
  moistureMax: number; // % x100
  calorificMin: number; // kcal/kg
  cokingMin: number; // G
}

export interface QualityInt {
  ash: number; // % x100
  sulfur: number; // % x100
  moisture: number; // % x100
  calorific: number;
  coking: number;
}

export interface StepFact {
  signer: Party;
  signedAt: string;
  docHash?: Hex;
  docName?: string;
  txHash?: Hex;
}

export type RecordedStep = Exclude<StepKey, "settle">;

export interface LotFacts {
  id: string;
  createdAt: string;
  quantityKg: number;
  priceMicroPerT: bigint;
  spec: SpecInt;
  seller: Party;
  buyer: Party;
  trade?: StepFact;
  load?: StepFact & { kg: number };
  assay?: StepFact & { quality: QualityInt };
  border?: StepFact & { kg: number };
  receive?: StepFact & { kg: number };
  settleTxHash?: Hex;
}

const pct = (v: number) => Math.round(v * 100);

export const specToInt = (s: QualitySpec): SpecInt => ({
  ashMax: pct(s.ashMax),
  sulfurMax: pct(s.sulfurMax),
  moistureMax: pct(s.moistureMax),
  calorificMin: Math.round(s.calorificMin),
  cokingMin: Math.round(s.cokingMin),
});

export const specFromInt = (s: SpecInt): QualitySpec => ({
  ashMax: s.ashMax / 100,
  sulfurMax: s.sulfurMax / 100,
  moistureMax: s.moistureMax / 100,
  calorificMin: s.calorificMin,
  cokingMin: s.cokingMin,
});

export const qualityToInt = (q: QualityResult): QualityInt => ({
  ash: pct(q.ash),
  sulfur: pct(q.sulfur),
  moisture: pct(q.moisture),
  calorific: Math.round(q.calorific),
  coking: Math.round(q.coking),
});

export const qualityFromInt = (q: QualityInt): QualityResult => ({
  ash: q.ash / 100,
  sulfur: q.sulfur / 100,
  moisture: q.moisture / 100,
  calorific: q.calorific,
  coking: q.coking,
});

export const tonnesToKg = (t: number) => Math.round(t * 1000);
export const kgToTonnes = (kg: number) => kg / 1000;

export const usdtToMicro = (usdt: number): bigint => BigInt(Math.round(usdt * 1_000_000));

/** micro-USDT → "766560.00" (truncated to 2 decimals, no grouping). */
export function formatMicro(micro: bigint): string {
  const neg = micro < 0n;
  const abs = neg ? -micro : micro;
  const whole = abs / 1_000_000n;
  const cents = (abs % 1_000_000n) / 10_000n;
  return `${neg ? "-" : ""}${whole}.${cents.toString().padStart(2, "0")}`;
}
