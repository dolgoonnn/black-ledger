import raw from "../fixtures/samples.json";
import type { DocumentRecord, Hex, Quality, Slot, Source } from "./types";

/**
 * Known sample documents, keyed by file hash. In production this is OCR / AI extraction; in the
 * demo the files are fixed, so a lookup gives the same answer every time and can't fail on stage.
 */
export interface SampleFixture {
  hash: Hex;
  lotId: string;
  slot: Slot;
  fileName: string;
  issuer: string;
  docNo: string;
  issuedAt: string;
  source: Source;
  weightT?: number;
  quality?: Quality;
}

export const SAMPLES = raw as SampleFixture[];
const BY_HASH = new Map(SAMPLES.map((s) => [s.hash.toLowerCase(), s]));

export function recognize(hash: Hex): SampleFixture | undefined {
  return BY_HASH.get(hash.toLowerCase());
}

export function sampleFor(lotId: string, slot: Slot): SampleFixture {
  const s = SAMPLES.find((x) => x.lotId === lotId && x.slot === slot);
  if (!s) throw new Error(`no sample for ${lotId}/${slot}`);
  return s;
}

export function docFromSample(s: SampleFixture, uploadedAt: string, uploadedBy: string): DocumentRecord {
  return {
    slot: s.slot,
    fileName: s.fileName,
    hash: s.hash,
    issuer: s.issuer,
    docNo: s.docNo,
    issuedAt: s.issuedAt,
    source: s.source,
    extraction: "recognized",
    weightT: s.weightT,
    quality: s.quality,
    uploadedAt,
    uploadedBy,
  };
}
