import { ACTION_PAST, OFFICER, REASONS, SLOT_LABEL } from "./domain/labels";
import { reconcile, summaryOf, viewOf } from "./domain/reconcile";
import { buildRecord, fileHash, recordHash } from "./domain/record";
import { docFromSample, recognize } from "./domain/samples";
import { seedLots } from "./domain/seed";
import {
  SLOTS,
  type Action,
  type DocumentRecord,
  type Hex,
  type Lot,
  type LotSummary,
  type LotView,
  type Quality,
  type Slot,
  type VerifyResult,
} from "./domain/types";
import { ChainNotary, chainConfigFromEnv } from "./notary/chain";
import { MockNotary } from "./notary/mock";
import type { Notary } from "./notary/types";
import { MemoryStore, storeFromEnv, type LotStore } from "./store";

export type ErrorCode = "NOT_FOUND" | "VALIDATION" | "NEEDS_MANUAL" | "CONFLICT" | "NOTARY";

export class AppError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "AppError";
  }
}

/**
 * Structural check, not instanceof: Next bundles route handlers and pages separately, and the
 * shared service (on globalThis) may throw an AppError from another bundle's copy of the class.
 */
export function isAppError(e: unknown): e is AppError {
  if (!(e instanceof Error) || e.name !== "AppError" || !("code" in e)) return false;
  const { code } = e;
  return typeof code === "string" && code in ERROR_STATUS;
}

export const ERROR_STATUS: Record<ErrorCode, number> = { NOT_FOUND: 404, VALIDATION: 400, NEEDS_MANUAL: 422, CONFLICT: 409, NOTARY: 502 };

/** Fields the officer types when a file isn't recognised (production: OCR confidence too low). */
export interface ManualFields {
  weightT?: number;
  quality?: Quality;
  issuer?: string;
  docNo?: string;
}

const MAX_FILE_BYTES = 15 * 1024 * 1024;

export class LedgerService {
  constructor(
    readonly notary: Notary,
    private readonly now: () => Date = () => new Date(),
    readonly store: LotStore = new MemoryStore(),
  ) {}

  /** Every call reads the stored lots afresh: another function may have changed them. */
  private async lots(): Promise<Map<string, Lot>> {
    let list = await this.store.load();
    if (!list) {
      list = seedLots(this.now());
      await this.store.save(list);
    }
    return new Map(list.map((l) => [l.terms.lotId, l]));
  }

  private save(lots: Map<string, Lot>): Promise<void> {
    return this.store.save([...lots.values()]);
  }

  async reset(): Promise<void> {
    await this.store.save(seedLots(this.now()));
  }

  async listLots(): Promise<LotSummary[]> {
    return [...(await this.lots()).values()].map((l) => summaryOf(viewOf(l)));
  }

  async getLot(id: string): Promise<LotView> {
    return viewOf(lotIn(await this.lots(), id));
  }

  /**
   * Attach a document to a lot slot. A recognised sample fills its fields automatically;
   * anything else needs the officer to type the weight (or quality) and is flagged as manual.
   */
  async addDocument(id: string, slot: Slot, file: { name: string; bytes: Uint8Array }, manual?: ManualFields): Promise<LotView> {
    const lots = await this.lots();
    const lot = lotIn(lots, id);
    if (!SLOTS.includes(slot)) throw new AppError("VALIDATION", `Тодорхойгүй баримтын төрөл: ${slot}`);
    if (lot.decision) throw new AppError("CONFLICT", "Энэ лотын шийдвэр битүүмжлэгдсэн. Баримт нэмэх боломжгүй.");
    if (file.bytes.length === 0) throw new AppError("VALIDATION", "Файл хоосон байна.");
    if (file.bytes.length > MAX_FILE_BYTES) throw new AppError("VALIDATION", "Файл 15 МБ-аас их байна.");

    const hash = fileHash(file.bytes);
    // A known document filed under the wrong slot or lot is the more useful error, so check it first.
    const known = recognize(hash);
    if (known && known.slot !== slot) {
      throw new AppError("VALIDATION", `Энэ файл «${SLOT_LABEL[known.slot]}» байна, «${SLOT_LABEL[slot]}» биш.`);
    }
    if (known && known.lotId !== lot.terms.lotId) {
      throw new AppError("VALIDATION", `Энэ баримт ${known.lotId} лотынх байна.`);
    }
    for (const other of lots.values()) {
      for (const s of SLOTS) {
        const d = other.docs[s];
        if (d && d.hash === hash && !(other.terms.lotId === lot.terms.lotId && s === slot)) {
          throw new AppError("CONFLICT", `Энэ файл аль хэдийн ${other.terms.lotId} лотын «${SLOT_LABEL[s]}»-д бүртгэгдсэн.`);
        }
      }
    }

    const at = this.now().toISOString();
    let doc: DocumentRecord;
    if (known) {
      doc = { ...docFromSample(known, at, OFFICER), fileName: file.name || known.fileName };
    } else {
      doc = this.manualDoc(slot, hash, file.name, at, manual);
    }

    lot.docs[slot] = doc;
    lot.events.push({
      at,
      actor: OFFICER,
      kind: "document",
      text: `${SLOT_LABEL[slot]} ${doc.extraction === "manual" ? "гараар бүртгэв" : "хүлээн авав"}${doc.docNo ? ` · ${doc.docNo}` : ""}`,
      ref: hash,
    });
    await this.save(lots);
    return viewOf(lot);
  }

  async removeDocument(id: string, slot: Slot): Promise<LotView> {
    const lots = await this.lots();
    const lot = lotIn(lots, id);
    if (lot.decision) throw new AppError("CONFLICT", "Битүүмжлэгдсэн лотын баримтыг устгах боломжгүй.");
    const doc = lot.docs[slot];
    if (!doc) throw new AppError("NOT_FOUND", "Баримт олдсонгүй.");
    delete lot.docs[slot];
    lot.events.push({ at: this.now().toISOString(), actor: OFFICER, kind: "document", text: `${SLOT_LABEL[slot]} хасав`, ref: doc.hash });
    await this.save(lots);
    return viewOf(lot);
  }

  /** Record the officer's decision and seal it on the public notary. */
  async decide(id: string, action: Action, reason: string, note?: string): Promise<LotView> {
    const lot = lotIn(await this.lots(), id);
    if (lot.decision) throw new AppError("CONFLICT", "Энэ лотын шийдвэр аль хэдийн битүүмжлэгдсэн.");
    if (!REASONS[action]) throw new AppError("VALIDATION", "Шийдвэрийн төрөл буруу.");
    if (!reason.trim()) throw new AppError("VALIDATION", "Шалтгаанаа сонгоно уу.");

    const r = reconcile(lot);
    if (r.docsReceived === 0) throw new AppError("VALIDATION", "Баримтгүй лотод шийдвэр гаргах боломжгүй.");
    if (action === "release" && r.recommendation !== "release") {
      throw new AppError("VALIDATION", "Зөрүү эсвэл дутуу баримттай лотын гэрээг дүгнэх боломжгүй.");
    }

    const decidedAt = this.now().toISOString();
    const record = buildRecord(lot, action, reason, decidedAt);
    const hash = recordHash(record);
    const documents = record.documents.map((d) => ({ slot: d.slot as Slot, hash: d.hash }));

    let seal;
    try {
      seal = await this.notary.seal({ recordHash: hash, lotId: lot.terms.lotId, action, documentHashes: documents.map((d) => d.hash) });
    } catch (err) {
      throw new AppError("NOTARY", `Битүүмжлэл амжилтгүй: ${err instanceof Error ? err.message : String(err)}`);
    }

    // The seal takes seconds; re-read so changes to other lots made meanwhile are not overwritten.
    const lots = await this.lots();
    const fresh = lotIn(lots, id);
    if (fresh.decision) throw new AppError("CONFLICT", "Энэ лотын шийдвэр аль хэдийн битүүмжлэгдсэн.");
    fresh.decision = { action, reason, note: note?.trim() || undefined, decidedAt, decidedBy: OFFICER, recordHash: hash, documents, seal };
    fresh.events.push({ at: decidedAt, actor: OFFICER, kind: "decision", text: `${ACTION_PAST[action]}: ${reason}` });
    fresh.events.push({ at: seal.sealedAt, actor: "LotNotary", kind: "seal", text: `Нийтийн бүртгэлд битүүмжлэв · ${documents.length} баримт`, ref: seal.txHash });
    await this.save(lots);
    return viewOf(fresh);
  }

  /** Check a file: is it in our records, and (independently) on the public chain? */
  async verify(bytes: Uint8Array): Promise<VerifyResult> {
    const hash = fileHash(bytes);
    return this.verifyHash(hash);
  }

  async verifyHash(hash: Hex): Promise<VerifyResult> {
    const result: VerifyResult = { hash };
    for (const lot of (await this.lots()).values()) {
      for (const s of SLOTS) {
        const d = lot.docs[s];
        if (d?.hash === hash) {
          result.document = { lotId: lot.terms.lotId, slot: s, issuer: d.issuer, fileName: d.fileName, docNo: d.docNo };
        }
      }
    }
    try {
      const rec = await this.notary.findDocument(hash);
      if (rec) result.onChain = rec;
    } catch (err) {
      throw new AppError("NOTARY", `Нийтийн бүртгэлээс шалгаж чадсангүй: ${err instanceof Error ? err.message : String(err)}`);
    }
    return result;
  }

  /** Public record page: the sealed decision, re-checked against the chain. */
  async publicRecord(recordHashHex: Hex) {
    const lot = [...(await this.lots()).values()].find((l) => l.decision?.recordHash === recordHashHex);
    const onChain = await this.notary.findRecord(recordHashHex).catch(() => undefined);
    if (!lot && !onChain) throw new AppError("NOT_FOUND", "Ийм бүртгэл олдсонгүй.");
    return { lot: lot ? viewOf(lot) : undefined, onChain };
  }

  private manualDoc(slot: Slot, hash: Hex, fileName: string, at: string, m?: ManualFields): DocumentRecord {
    if (slot === "lab") {
      const q = m?.quality;
      const valid = q && Object.values(q).every((v) => typeof v === "number" && Number.isFinite(v) && v >= 0);
      if (!valid) throw new AppError("NEEDS_MANUAL", "Файлыг таньсангүй. Чанарын үзүүлэлтүүдийг гараар оруулна уу.");
    } else {
      const w = m?.weightT;
      if (typeof w !== "number" || !Number.isFinite(w) || w <= 0 || w > 20_000) {
        throw new AppError("NEEDS_MANUAL", "Файлыг таньсангүй. Жинг (тонноор) гараар оруулна уу.");
      }
    }
    return {
      slot,
      fileName: fileName || "document",
      hash,
      issuer: m?.issuer?.trim() || "Тодорхойгүй",
      docNo: m?.docNo?.trim() || undefined,
      source: "paper",
      extraction: "manual",
      weightT: slot === "lab" ? undefined : m?.weightT,
      quality: slot === "lab" ? m?.quality : undefined,
      uploadedAt: at,
      uploadedBy: OFFICER,
    };
  }

}

function lotIn(lots: Map<string, Lot>, id: string): Lot {
  const lot = lots.get(id);
  if (!lot) throw new AppError("NOT_FOUND", `${id} лот олдсонгүй.`);
  return lot;
}

// One service per server process (state itself lives in the store). Survives Next dev hot reloads.
const g = globalThis as unknown as { __blService?: LedgerService };

export function service(): LedgerService {
  if (!g.__blService) {
    const notary: Notary = process.env.NOTARY_MODE === "chain" ? new ChainNotary(chainConfigFromEnv()) : new MockNotary();
    g.__blService = new LedgerService(notary, undefined, storeFromEnv());
  }
  return g.__blService;
}
