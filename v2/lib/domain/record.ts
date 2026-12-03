import { keccak256, toHex } from "viem";
import { SLOTS, type Action, type Hex, type Lot } from "./types";

/**
 * The record that gets sealed. Canonical: fixed key order, documents in slot order, weights in
 * kg as integers. Anyone holding the same facts can recompute the hash and compare it with the
 * one on chain.
 */
export interface SealedRecord {
  v: 1;
  lotId: string;
  contractNo: string;
  quantityKg: number;
  toleranceBps: number;
  action: Action;
  reason: string;
  decidedAt: string;
  documents: { slot: string; hash: Hex; weightKg: number | null }[];
}

export function buildRecord(lot: Lot, action: Action, reason: string, decidedAt: string): SealedRecord {
  return {
    v: 1,
    lotId: lot.terms.lotId,
    contractNo: lot.terms.contractNo,
    quantityKg: Math.round(lot.terms.quantityT * 1000),
    toleranceBps: lot.terms.toleranceBps,
    action,
    reason,
    decidedAt,
    documents: SLOTS.filter((s) => lot.docs[s]).map((s) => {
      const d = lot.docs[s]!;
      return { slot: s, hash: d.hash, weightKg: d.weightT === undefined ? null : Math.round(d.weightT * 1000) };
    }),
  };
}

export function canonicalJson(r: SealedRecord): string {
  // Key order is fixed by construction above; JSON.stringify keeps insertion order.
  return JSON.stringify({
    v: r.v,
    lotId: r.lotId,
    contractNo: r.contractNo,
    quantityKg: r.quantityKg,
    toleranceBps: r.toleranceBps,
    action: r.action,
    reason: r.reason,
    decidedAt: r.decidedAt,
    documents: r.documents.map((d) => ({ slot: d.slot, hash: d.hash, weightKg: d.weightKg })),
  });
}

export function recordHash(r: SealedRecord): Hex {
  return keccak256(toHex(canonicalJson(r)));
}

export function fileHash(bytes: Uint8Array): Hex {
  return keccak256(bytes);
}
