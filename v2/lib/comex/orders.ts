// One exchange trade (an order of N lots of 6,400 t) and the lots it creates.
// Real trades come from comex.mse.mn and carry no documents here yet: in a pilot the terminal,
// lab, customs and buyer feeds fill them. The demo trade groups the seeded lots, whose
// documents are samples, so the whole trade → lot → document path can be shown end to end.

import { SPEC } from "../domain/seed";
import type { LotSummary } from "../domain/types";
import type { ComexLot } from "./parse";

export const LOT_T = 6400;
export const DEMO_CODE = "DEMO";

export interface TradeLot {
  /** Stable id: the demo lot id, or `<product code>-<n>` for an exchange lot. */
  id: string;
  quantityT: number;
  docsReceived: number;
  /** Present for demo lots: the workspace exists and can be opened. */
  summary?: LotSummary;
}

export interface Trade {
  order: ComexLot;
  demo: boolean;
  lots: TradeLot[];
}

/** An exchange order split into its 6,400 t lots, none with documents yet. */
export function tradeFromComex(order: ComexLot): Trade {
  const n = order.lots ?? (order.tonnes ? Math.round(order.tonnes / LOT_T) : 0);
  const per = n > 0 && order.tonnes ? order.tonnes / n : LOT_T;
  return {
    order,
    demo: false,
    lots: Array.from({ length: n }, (_, i) => ({ id: `${order.code}-${i + 1}`, quantityT: per, docsReceived: 0 })),
  };
}

/** The seeded lots, presented as one demo trade in the same shape as an exchange order. */
export function demoTrade(lots: LotSummary[]): Trade {
  const tonnes = lots.reduce((s, l) => s + l.quantityT, 0);
  const value = lots.reduce((s, l) => s + l.quantityT * l.pricePerT, 0);
  const order: ComexLot = {
    code: DEMO_CODE,
    orderNo: "Демо",
    tradeDate: "",
    product: "Нүүрс",
    productType: "Баяжуулсан",
    category: "Коксжих нүүрс, баяжмал",
    contractType: "Спот",
    seller: lots[0]?.seller ?? "Худалдагч А",
    currency: "USD",
    price: tonnes ? Math.round((value / tonnes) * 10) / 10 : undefined,
    totalValue: value,
    lots: lots.length,
    tonnes,
    specText: `Ash ≤ ${SPEC.ashMax}% · Sulfur ≤ ${SPEC.sulfurMax}% · Total moisture ≤ ${SPEC.moistureMax}% · Qnet ≥ ${SPEC.calorificMin} · G ≥ ${SPEC.cokingMin}`,
    sourceUrl: "",
  };
  return {
    order,
    demo: true,
    lots: lots.map((l) => ({ id: l.lotId, quantityT: l.quantityT, docsReceived: l.docsReceived, summary: l })),
  };
}

export function tradeDocs(t: Trade) {
  return { received: t.lots.reduce((s, l) => s + l.docsReceived, 0), expected: t.lots.length * 4 };
}
