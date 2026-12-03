import { keccak256, toHex } from "viem";
import type { Hex, SealProof } from "../domain/types";
import type { ChainRecord, Notary } from "./types";

/** In-memory notary with the same rules as LotNotary.sol (operator-only is implied, no re-seal). */
export class MockNotary implements Notary {
  readonly network = "mock" as const;
  private records = new Map<Hex, ChainRecord>();
  private docs = new Map<Hex, Hex>();
  private n = 0;

  constructor(private readonly now: () => Date = () => new Date()) {}

  async seal({ recordHash, lotId, action, documentHashes }: Parameters<Notary["seal"]>[0]): Promise<SealProof> {
    if (this.records.has(recordHash)) throw new Error(`AlreadySealed(${recordHash})`);
    this.n += 1;
    const txHash = keccak256(toHex(`mock-seal-${this.n}-${recordHash}`));
    const sealedAt = this.now().toISOString();
    this.records.set(recordHash, { recordHash, lotId, action, sealedAt, txHash });
    for (const d of documentHashes) this.docs.set(d.toLowerCase() as Hex, recordHash);
    return { network: this.network, txHash, sealedAt, blockNumber: String(this.n) };
  }

  async findDocument(documentHash: Hex) {
    const rec = this.docs.get(documentHash.toLowerCase() as Hex);
    return rec ? this.records.get(rec) : undefined;
  }

  async findRecord(recordHash: Hex) {
    return this.records.get(recordHash);
  }
}
