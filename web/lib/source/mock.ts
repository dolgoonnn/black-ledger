// In-memory LedgerSource with the same rules as the contract.
// Lets the UI be built before the chain is wired (DATA_SOURCE=mock).

import { keccak256, toHex } from "viem";
import { deriveLot, royaltyRow, summarize } from "../domain/derive";
import {
  qualityToInt,
  specToInt,
  tonnesToKg,
  usdtToMicro,
  type LotFacts,
  type RecordedStep,
  type StepFact,
} from "../domain/facts";
import { mockRoleKeys, partiesFromKeys } from "../domain/parties";
import { evaluate } from "../domain/rules";
import { DEMO_LOTS, DEMO_PRICE_PER_T, DEMO_QUALITY, DEMO_QUANTITY_T, DEMO_SPEC } from "../domain/seed";
import { STEP_ROLE, type Hex, type Lot, type Party, type VerifyResult } from "../domain/types";
import { assertNextStep, validateInput } from "./validate";
import { LedgerError, type DocumentUpload, type LedgerSource, type StepInput } from "./types";

export interface MockOptions {
  delayMs?: number;
  now?: () => Date;
}

export class MockSource implements LedgerSource {
  private lots = new Map<string, LotFacts>();
  private docs = new Map<Hex, { lotId: string; step: RecordedStep }>();
  private counter = 0;
  private readonly parties = partiesFromKeys(mockRoleKeys());
  private readonly delayMs: number;
  private readonly now: () => Date;

  constructor(opts: MockOptions = {}) {
    this.delayMs = opts.delayMs ?? 1500;
    this.now = opts.now ?? (() => new Date());
    this.seed();
  }

  async listLots() {
    return [...this.lots.values()].map((f) => summarize(deriveLot(f)));
  }

  async getLot(id: string): Promise<Lot> {
    return deriveLot(this.facts(id));
  }

  async submitStep(id: string, input: StepInput, doc?: DocumentUpload): Promise<Lot> {
    const f = this.facts(id);
    validateInput(input);
    assertNextStep(f, input);
    if (this.delayMs > 0) await new Promise((r) => setTimeout(r, this.delayMs));
    const docHash = doc ? keccak256(doc.bytes) : undefined;
    this.record(f, input, docHash, doc?.name);
    return deriveLot(f);
  }

  async royalty() {
    return [...this.lots.values()].map((f) => royaltyRow(deriveLot(f)));
  }

  async verify(bytes: Uint8Array): Promise<VerifyResult> {
    const hash = keccak256(bytes);
    const hit = this.docs.get(hash);
    if (!hit) return { hash, match: null };
    const fact = this.facts(hit.lotId)[hit.step] as StepFact;
    return {
      hash,
      match: { lotId: hit.lotId, step: hit.step, signer: fact.signer, signedAt: fact.signedAt, txHash: fact.txHash },
    };
  }

  async reset() {
    this.lots.clear();
    this.docs.clear();
    this.seed();
    return this.listLots();
  }

  // --- internals ---

  private facts(id: string): LotFacts {
    const f = this.lots.get(id);
    if (!f) throw new LedgerError("LOT_NOT_FOUND", `${id} олдсонгүй.`);
    return f;
  }

  private fakeTx(): Hex {
    this.counter += 1;
    return keccak256(toHex(`mock-tx-${this.counter}-${this.now().getTime()}`));
  }

  private fact(signer: Party, docHash?: Hex, docName?: string, at?: Date): StepFact {
    return { signer, signedAt: (at ?? this.now()).toISOString(), docHash, docName, txHash: this.fakeTx() };
  }

  private record(f: LotFacts, input: StepInput, docHash?: Hex, docName?: string, at?: Date) {
    const role = STEP_ROLE[input.step];
    if (!role) throw new LedgerError("VALIDATION", `"${input.step}" алхамд гарын үсэг зурах тал байхгүй.`);
    const base = this.fact(this.parties[role], docHash, docName, at);
    switch (input.step) {
      case "load":
        f.load = { ...base, kg: tonnesToKg(input.weightT) };
        break;
      case "border":
        f.border = { ...base, kg: tonnesToKg(input.weightT) };
        break;
      case "receive":
        f.receive = { ...base, kg: tonnesToKg(input.weightT) };
        break;
      case "assay":
        f.assay = { ...base, quality: qualityToInt(input.quality) };
        break;
    }
    if (docHash) this.docs.set(docHash, { lotId: f.id, step: input.step });
    // Settlement runs in the same transaction as the step that decides it.
    if (evaluate(f).status !== "in_progress") f.settleTxHash = base.txHash;
  }

  private seed() {
    const start = this.now().getTime() - 3 * 60 * 60 * 1000;
    const at = (minutes: number) => new Date(start + minutes * 60 * 1000);
    DEMO_LOTS.forEach((d, i) => {
      const t0 = i * 30;
      const tradeDoc = keccak256(toHex(`${d.id}:trade-confirmation`));
      const f: LotFacts = {
        id: d.id,
        createdAt: at(t0).toISOString(),
        quantityKg: tonnesToKg(DEMO_QUANTITY_T),
        priceMicroPerT: usdtToMicro(DEMO_PRICE_PER_T),
        spec: specToInt(DEMO_SPEC),
        seller: this.parties.mine,
        buyer: this.parties.buyer,
        trade: this.fact(this.parties.exchange, tradeDoc, `${d.id}-арилжааны-баталгаа.pdf`, at(t0)),
      };
      this.docs.set(tradeDoc, { lotId: d.id, step: "trade" });
      if (d.seededThrough === "assay") {
        const loadDoc = keccak256(toHex(`${d.id}:mine-weighbridge`));
        const assayDoc = keccak256(toHex(`${d.id}:lab-certificate`));
        this.record(f, { step: "load", weightT: d.mineT }, loadDoc, `${d.id}-уурхайн-жин.pdf`, at(t0 + 20));
        this.record(f, { step: "assay", quality: DEMO_QUALITY }, assayDoc, `${d.id}-шинжилгээ.pdf`, at(t0 + 60));
      }
      this.lots.set(d.id, f);
    });
  }
}
