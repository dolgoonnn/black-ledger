import { describe, expect, it } from "vitest";
import { cnyExVat, compareToBorder, gradeOf, type RefPoint } from "./benchmark";
import type { ComexLot } from "./parse";

const t = (o: Partial<ComexLot>): ComexLot => ({
  code: "C01-1", orderNo: "", tradeDate: "2026-11-10", product: "Нүүрс", productType: "", category: "Баяжуулсан коксжих нүүрс",
  contractType: "Спот", seller: "А ХХК", currency: "CNY", specText: "", sourceUrl: "", price: 1000, ...o,
});
const ref = (o: Partial<RefPoint>): RefPoint => ({
  date: "2026-11-05", grade: "washed", price: 1356, currency: "CNY", vat: true, basis: "ex-stock Ganqimaodu incl VAT", source: "x", url: "", quote: "", ...o,
});
const fx = { "2026-11": 6.7 };

describe("cnyExVat", () => {
  it("takes 13% VAT off and converts USD with the month's rate", () => {
    expect(cnyExVat(1130, "CNY", true, "2026-11", fx)).toBeCloseTo(1000);
    expect(cnyExVat(100, "USD", false, "2026-11", fx)).toBeCloseTo(670);
    expect(cnyExVat(100, "USD", false, "2020-01", fx)).toBeUndefined();
    expect(cnyExVat(100, "MNT", false, "2026-11", fx)).toBeUndefined();
  });
});

describe("compareToBorder", () => {
  it("compares with the nearest quote of the same grade, VAT excluded", () => {
    const c = compareToBorder(t({}), [ref({ date: "2026-10-01" }), ref({ price: 1243 })], fx);
    expect(c?.ref.date).toBe("2026-11-05");
    expect(c?.refCny).toBeCloseTo(1100);
    expect(c?.gap).toBeCloseTo(1000 / 1100 - 1);
    expect(c?.days).toBe(5);
  });

  it("converts a USD trade before comparing", () => {
    const c = compareToBorder(t({ currency: "USD", price: 150 }), [ref({ price: 1130 })], fx);
    expect(c?.tradeCny).toBeCloseTo(1005);
    expect(c?.gap).toBeCloseTo(1005 / 1000 - 1);
  });

  it("says nothing without a quote of the same grade within a month", () => {
    expect(compareToBorder(t({}), [ref({ date: "2026-09-01" })], fx)).toBeUndefined();
    expect(compareToBorder(t({}), [ref({ grade: "thermal" })], fx)).toBeUndefined();
    expect(compareToBorder(t({ category: "Чийг багатай хүрэн нүүрс" }), [ref({})], fx)).toBeUndefined();
    expect(gradeOf("1/3 коксжих нүүрс")).toBe("third");
  });
});
