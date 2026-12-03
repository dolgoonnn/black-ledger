import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { money, parseTradingDates, parseTradingDay, quantity, tableRows } from "./parse";

const fixture = (name: string) => readFileSync(join(__dirname, "__fixtures__", name), "utf8");

describe("comex trading report parser", () => {
  it("reads a single-lot day (CNY, washed coking coal)", () => {
    const [lot, ...rest] = parseTradingDay(fixture("day-2026-12-02.html"), "u");
    expect(rest).toHaveLength(0);
    expect(lot).toMatchObject({
      code: "C01-2026120201",
      orderNo: "ER-26219",
      tradeDate: "2026-12-02",
      contractType: "Форвард",
      currency: "CNY",
      floorPrice: 1150,
      price: 1165,
      totalValue: 14_912_000,
      lots: 2,
      tonnes: 12_800,
      bidders: 4,
    });
    expect(lot.specText).toContain("Ash (dry, %) ≤ 11.0%");
  });

  it("reads a multi-lot day column by column (USD)", () => {
    const lots = parseTradingDay(fixture("day-2026-11-30.html"), "u");
    expect(lots.map((l) => l.code)).toEqual(["C04-2026113002", "C03-2026113001"]);
    expect(lots[0]).toMatchObject({ orderNo: "26131-13 CO", currency: "USD", price: 115.4, tonnes: 32_000, lots: 5 });
    expect(lots[1]).toMatchObject({ category: "Дэгдэмхий бодис дунд, коксжих нүүрс", price: 157.8 });
    // tonnes × price = published total
    for (const l of lots) expect(l.tonnes! * l.price!).toBeCloseTo(l.totalValue!, 0);
  });

  it("lists trading dates newest first, without duplicates", () => {
    const dates = parseTradingDates(fixture("list.html"));
    expect(dates[0]).toBe("2026-12-02");
    expect(new Set(dates).size).toBe(dates.length);
    expect(dates).toEqual([...dates].sort().reverse());
  });

  it("fails closed on pages without the report table", () => {
    expect(tableRows("<html><body>maintenance</body></html>")).toEqual([]);
    expect(parseTradingDay("<table id=\"mainTable\"><tr><td>Бүтээгдэхүүний код</td><td>n/a</td></tr></table>", "u")).toEqual([]);
  });

  it("parses money and quantity cells", () => {
    expect(money("97.9 USD /тонн")).toEqual({ value: 97.9, currency: "USD" });
    expect(money("3,692,800 USD")).toEqual({ value: 3_692_800, currency: "USD" });
    expect(money("—")).toEqual({});
    expect(quantity("5 Багц/32000 тонн/")).toEqual({ lots: 5, tonnes: 32_000 });
    expect(quantity(undefined)).toEqual({});
  });
});
