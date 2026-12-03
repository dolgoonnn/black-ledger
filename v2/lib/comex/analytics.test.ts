import { describe, expect, it } from "vitest";
import { mergeTrades, monthly, priceBook, sellerName, sellerStats, signalsOf } from "./analytics";
import type { ComexLot } from "./parse";

const t = (o: Partial<ComexLot>): ComexLot => ({
  code: "C01-1", orderNo: "ER-1", tradeDate: "2026-11-02", product: "Нүүрс", productType: "", category: "Коксжих",
  contractType: "Спот", seller: "А ХХК", currency: "USD", specText: "", sourceUrl: "", ...o,
});

describe("mergeTrades", () => {
  it("lets the live feed replace a snapshot row and sorts newest first", () => {
    const merged = mergeTrades(
      [t({ code: "A", price: 100, tradeDate: "2026-11-01" }), t({ code: "B", tradeDate: "2026-11-03" })],
      [t({ code: "A", price: 105, tradeDate: "2026-11-01" })],
    );
    expect(merged.map((x) => x.code)).toEqual(["B", "A"]);
    expect(merged[1].price).toBe(105);
  });
});

describe("signals", () => {
  const month = [100, 100, 100, 70, 130].map((price, i) => t({ code: `P${i}`, price }));
  const book = priceBook(month);

  it("flags trades 20% or more away from the month's median for the category", () => {
    expect(signalsOf(month[3], book).map((s) => s.kind)).toEqual(["price_low"]);
    expect(signalsOf(month[4], book).map((s) => s.kind)).toEqual(["price_high"]);
    expect(signalsOf(month[0], book)).toEqual([]);
  });

  it("flags a single bidder and a sale at the floor price", () => {
    expect(signalsOf(t({ bidders: 1, price: 100, floorPrice: 100 }), book).map((s) => s.kind)).toEqual(["single_bidder", "at_floor"]);
    expect(signalsOf(t({ bidders: 3, price: 101, floorPrice: 100 }), book)).toEqual([]);
  });

  it("does not compare against a month with fewer than 3 trades", () => {
    const thin = priceBook([t({ price: 100 }), t({ code: "X", price: 10 })]);
    expect(signalsOf(t({ price: 10 }), thin)).toEqual([]);
  });
});

describe("aggregates", () => {
  const trades = [
    t({ seller: "А ХХК", lots: 2, tonnes: 12_800, totalValue: 1_000, tradeDate: "2026-10-05", bidders: 1 }),
    t({ code: "C2", seller: "А ХХК", lots: 1, tonnes: 6_400, totalValue: 500, currency: "CNY", tradeDate: "2026-11-05" }),
    t({ code: "C3", seller: "Б ХХК", lots: 5, tonnes: 32_000, tradeDate: "2026-11-06" }),
  ];

  it("totals each seller, value kept per currency, biggest tonnage first", () => {
    const [b, a] = sellerStats(trades, priceBook(trades));
    expect(b).toMatchObject({ seller: "Б ХХК", trades: 1, lots: 5, tonnes: 32_000 });
    expect(a).toMatchObject({ seller: "А ХХК", trades: 2, lots: 3, tonnes: 19_200, value: { USD: 1_000, CNY: 500 }, first: "2026-10-05", last: "2026-11-05", flagged: 1 });
  });

  it("rolls tonnes up by month", () => {
    expect(monthly(trades)).toEqual([
      { month: "2026-10", trades: 1, tonnes: 12_800 },
      { month: "2026-11", trades: 2, tonnes: 38_400 },
    ]);
  });
});

describe("sellerName", () => {
  it("folds quotes, spacing and legal-form case into one spelling", () => {
    expect(sellerName({ seller: ' "Эрдэнэ  Ресурс" ххк ' })).toBe("Эрдэнэ Ресурс ХХК");
    expect(sellerName({ seller: "" })).toBe("Тодорхойгүй");
  });
});
