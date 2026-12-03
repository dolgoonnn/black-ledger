import type { Action, Hex, SealProof } from "../domain/types";

export interface ChainRecord {
  recordHash: Hex;
  lotId: string;
  action: Action;
  sealedAt: string;
  txHash: Hex;
  explorerUrl?: string;
}

/** The public notary. Only fingerprints go in; anyone can look them up. */
export interface Notary {
  readonly network: SealProof["network"];
  seal(input: { recordHash: Hex; lotId: string; action: Action; documentHashes: Hex[] }): Promise<SealProof>;
  /** Look a document up on the public record, independent of our database. */
  findDocument(documentHash: Hex): Promise<ChainRecord | undefined>;
  findRecord(recordHash: Hex): Promise<ChainRecord | undefined>;
}

export const ACTION_CODE: Record<Action, number> = { release: 1, hold: 2, retest: 3 };
export const CODE_ACTION: Record<number, Action> = { 1: "release", 2: "hold", 3: "retest" };
