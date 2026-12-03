import { describe, expect, it } from "vitest";
import type { LotSummary } from "../domain/types";
import { demoTrade, tradeDocs, tradeFromComex } from "./orders";
import type { ComexLot } from "./parse";

const order = (o: Partial<ComexLot>): ComexLot => ({
  code: "C01-2026120201", orderNo: "ER-1", tradeDate: "2026-12-02", product: "Нүүрс", productType: "", category: "",
  contractType: "Форвард", seller: "", currency: "CNY", specText: "", sourceUrl: "", ...o,
});

describe("trades", () => {
  it("splits an exchange order into its 6,400 t lots, all waiting for documents", () => {
    const t = tradeFromComex(order({ lots: 2, tonnes: 12_800 }));
    expect(t.lots.map((l) => l.id)).toEqual(["C01-2026120201-1", "C01-2026120201-2"]);
    expect(t.lots.every((l) => l.quantityT === 6400 && l.docsReceived === 0)).toBe(true);
    expect(tradeDocs(t)).toEqual({ received: 0, expected: 8 });
  });

  it("falls back to tonnes when the lot count is missing", () => {
    expect(tradeFromComex(order({ tonnes: 32_000 })).lots).toHaveLength(5);
    expect(tradeFromComex(order({})).lots).toHaveLength(0);
  });

  it("groups the demo lots into one trade with a weighted price", () => {
    const s = (lotId: string, price: number, docs: number): LotSummary => ({
      lotId, contractNo: "", seller: "", quantityT: 6400, pricePerT: price, status: "awaiting_docs", docsReceived: docs, findings: 0,
    });
    const t = demoTrade([s("A", 100, 4), s("B", 120, 0)]);
    expect(t.demo).toBe(true);
    expect(t.order).toMatchObject({ code: "DEMO", tonnes: 12_800, lots: 2, price: 110 });
    expect(tradeDocs(t)).toEqual({ received: 4, expected: 8 });
  });
});
