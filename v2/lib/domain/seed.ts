import { OFFICER, SLOT_LABEL } from "./labels";
import { docFromSample, sampleFor } from "./samples";
import type { AuditEvent, Lot, LotTerms, Slot } from "./types";

export const SPEC = { ashMax: 10.5, sulfurMax: 0.8, moistureMax: 9.0, calorificMin: 7000, cokingMin: 75 };
const ADJUSTMENT = { ashDiscountPerPct: 1.5, ashRejectAbove: 1.0 };

function terms(lotId: string, pricePerT: number, tradedAt: string): LotTerms {
  return {
    lotId,
    contractNo: `МХБ-${lotId}`,
    seller: "Худалдагч А (төрийн өмчит)",
    buyer: "Худалдан авагч Б (БНХАУ)",
    product: "Коксжих нүүрс, баяжмал",
    quantityT: 6400,
    pricePerT,
    toleranceBps: 50,
    spec: SPEC,
    adjustment: ADJUSTMENT,
    deliveryPoint: "DAP Гашуунсухайт",
    tradedAt,
  };
}

interface SeedLot {
  lotId: string;
  pricePerT: number;
  tradedDaysAgo: number;
  loadedDaysAgo?: number;
  uploaded: Slot[];
}

/** The demo inbox. CO-26-1187 starts empty: the presenter uploads its four files live. */
const SEED: SeedLot[] = [
  { lotId: "CO-26-1184", pricePerT: 126.4, tradedDaysAgo: 14, loadedDaysAgo: 9, uploaded: ["terminal", "lab", "customs", "buyer"] },
  { lotId: "CO-26-1187", pricePerT: 127.1, tradedDaysAgo: 11, loadedDaysAgo: 6, uploaded: [] },
  { lotId: "CO-26-1190", pricePerT: 125.8, tradedDaysAgo: 10, loadedDaysAgo: 6, uploaded: ["terminal", "lab"] },
  { lotId: "CO-26-1192", pricePerT: 124.9, tradedDaysAgo: 8, loadedDaysAgo: 4, uploaded: ["terminal", "lab", "customs", "buyer"] },
];

export function seedLots(now: Date): Lot[] {
  const day = 24 * 60 * 60 * 1000;
  const at = (daysAgo: number, hour = 10) => {
    const d = new Date(now.getTime() - daysAgo * day);
    d.setUTCHours(hour - 8, 0, 0, 0); // Ulaanbaatar local hour
    return d.toISOString();
  };
  return SEED.map((s) => {
    const events: AuditEvent[] = [
      { at: at(s.tradedDaysAgo, 11), actor: "МХБ арилжааны систем", kind: "trade", text: "Арилжаагаар хэлцэл хийгдэж гэрээ байгуулагдав (журам 3.1)" },
    ];
    if (s.loadedDaysAgo !== undefined) {
      events.push({ at: at(s.loadedDaysAgo, 9), actor: "Терминал №2", kind: "loading", text: "Ачилт эхэлсэн тухай мэдэгдэл (журам 7.11)" });
    }
    const lot: Lot = { terms: terms(s.lotId, s.pricePerT, at(s.tradedDaysAgo, 11)), loadedAt: s.loadedDaysAgo !== undefined ? at(s.loadedDaysAgo, 9) : undefined, docs: {}, events };
    s.uploaded.forEach((slot, i) => {
      const when = at((s.loadedDaysAgo ?? 0) - 1, 10 + i);
      const doc = docFromSample(sampleFor(s.lotId, slot), when, OFFICER);
      lot.docs[slot] = doc;
      events.push({ at: when, actor: OFFICER, kind: "document", text: `${SLOT_LABEL[slot]} хүлээн авав · ${doc.docNo}`, ref: doc.hash });
    });
    return lot;
  });
}
