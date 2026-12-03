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
  private lots = new Map<string, Lot>();

  constructor(
    readonly notary: Notary,
    private readonly now: () => Date = () => new Date(),
  ) {
    this.reset();
  }

  reset() {
    this.lots.clear();
    for (const lot of seedLots(this.now())) this.lots.set(lot.terms.lotId, lot);
  }

  listLots(): LotSummary[] {
    return [...this.lots.values()].map((l) => summaryOf(viewOf(l)));
  }

  getLot(id: string): LotView {
    return viewOf(this.lot(id));
  }

  /**
   * Attach a document to a lot slot. A recognised sample fills its fields automatically;
   * anything else needs the officer to type the weight (or quality) and is flagged as manual.
   */
  addDocument(id: string, slot: Slot, file: { name: string; bytes: Uint8Array }, manual?: ManualFields): LotView {
    const lot = this.lot(id);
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
    for (const other of this.lots.values()) {
      for (const s of SLOTS) {
        const d = other.docs[s];
        if (d && d.hash === hash && !(other === lot && s === slot)) {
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
    return viewOf(lot);
  }

  removeDocument(id: string, slot: Slot): LotView {
    const lot = this.lot(id);
    if (lot.decision) throw new AppError("CONFLICT", "Битүүмжлэгдсэн лотын баримтыг устгах боломжгүй.");
    const doc = lot.docs[slot];
    if (!doc) throw new AppError("NOT_FOUND", "Баримт олдсонгүй.");
    delete lot.docs[slot];
    lot.events.push({ at: this.now().toISOString(), actor: OFFICER, kind: "document", text: `${SLOT_LABEL[slot]} хасав`, ref: doc.hash });
    return viewOf(lot);
  }

  /** Record the officer's decision and seal it on the public notary. */
  async decide(id: string, action: Action, reason: string, note?: string): Promise<LotView> {
    const lot = this.lot(id);
    if (lot.decision) throw new AppError("CONFLICT", "Энэ лотын шийдвэр аль хэдийн битүүмжлэгдсэн.");
    if (!REASONS[action]) throw new AppError("VALIDATION", "Шийдвэрийн төрөл буруу.");
    if (!reason.trim()) throw new AppError("VALIDATION", "Шалтгаанаа сонгоно уу.");

    const r = reconcile(lot);
    if (r.docsReceived === 0) throw new AppError("VALIDATION", "Баримтгүй лотод шийдвэр гаргах боломжгүй.");
    if (action === "release" && r.recommendation !== "release") {
      throw new AppError("VALIDATION", "Зөрүү эсвэл дутуу баримттай лотын дэнчинг суллах боломжгүй.");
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

    lot.decision = { action, reason, note: note?.trim() || undefined, decidedAt, decidedBy: OFFICER, recordHash: hash, documents, seal };
    lot.events.push({ at: decidedAt, actor: OFFICER, kind: "decision", text: `${ACTION_PAST[action]}: ${reason}` });
    lot.events.push({ at: seal.sealedAt, actor: "LotNotary", kind: "seal", text: `Нийтийн бүртгэлд битүүмжлэв · ${documents.length} баримт`, ref: seal.txHash });
    return viewOf(lot);
  }

  /** Check a file: is it in our records, and (independently) on the public chain? */
  async verify(bytes: Uint8Array): Promise<VerifyResult> {
    const hash = fileHash(bytes);
    return this.verifyHash(hash);
  }

  async verifyHash(hash: Hex): Promise<VerifyResult> {
    const result: VerifyResult = { hash };
    for (const lot of this.lots.values()) {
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
    const lot = [...this.lots.values()].find((l) => l.decision?.recordHash === recordHashHex);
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

  private lot(id: string): Lot {
    const lot = this.lots.get(id);
    if (!lot) throw new AppError("NOT_FOUND", `${id} лот олдсонгүй.`);
    return lot;
  }
}

// One service per server process. Survives Next dev hot reloads via globalThis.
const g = globalThis as unknown as { __blService?: LedgerService };

export function service(): LedgerService {
  if (!g.__blService) {
    const notary: Notary = process.env.NOTARY_MODE === "chain" ? new ChainNotary(chainConfigFromEnv()) : new MockNotary();
    g.__blService = new LedgerService(notary);
  }
  return g.__blService;
}
