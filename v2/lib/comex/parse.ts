// Parsers for the public MSE mining-product trading reports on comex.mse.mn.
// Each trading day has one page, /show_trading_infos/YYYY-MM-DD, with a table whose first
// column is the field label and every further column is one traded lot. No HTML library:
// the markup is a flat table, and the parser fails closed (skips a column) on anything odd.

export interface ComexLot {
  /** Product code, e.g. C01-2026120201. Unique per traded lot on the exchange. */
  code: string;
  /** Seller's order registration number, e.g. ER-26219. */
  orderNo: string;
  tradeDate: string; // YYYY-MM-DD
  product: string; // Нүүрс, Зэс …
  productType: string; // Баяжуулсан / Боловсруулаагүй
  category: string; // Баяжуулсан коксжих нүүрс …
  contractType: string; // Спот / Форвард
  seller: string;
  bidders?: number;
  currency: string; // USD, CNY …
  floorPrice?: number; // per tonne
  price?: number; // per tonne, as traded
  totalValue?: number;
  lots?: number; // number of 6,400 t lots in the order
  tonnes?: number;
  /** Quality terms exactly as the exchange published them. Formats differ per seller. */
  specText: string;
  sourceUrl: string;
}

const LABELS = {
  product: "Бүтээгдэхүүний нэр",
  productType: "Бүтээгдэхүүний төрөл",
  category: "Ангилал",
  tradeDate: "Арилжаа зохион байгуулагдсан огноо",
  bidders: "Арилжаанд оролцсон худалдан авах санал гаргагчдын тоо",
  seller: "Худалдагч этгээдийн нэр",
  orderNo: "Захиалгын бүртгэлийн дугаар",
  contractType: "Гэрээний төрөл",
  code: "Бүтээгдэхүүний код",
  floorPrice: "Дуудах доод үнэ, валютын төрөл",
  price: "Хэлцэл хийгдсэн үнэ",
  totalValue: "Гэрээний нийт үнийн дүн",
  quantity: "Арилжсан бүтээгдэхүүний багцын тоо хэмжээ /тонн/",
  spec: "Арилжсан бүтээгдэхүүний чанарын үзүүлэлт",
} as const;

export const COMEX_ORIGIN = "https://comex.mse.mn";

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

export function textOf(fragment: string): string {
  return fragment
    .replace(/<[^>]+>/g, " ")
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
      if (e[0] === "#") {
        const code = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
        return Number.isFinite(code) ? String.fromCodePoint(code) : m;
      }
      return ENTITIES[e.toLowerCase()] ?? m;
    })
    .replace(/\s+/g, " ")
    .trim();
}

/** Rows of the report table as [label, ...values]. */
export function tableRows(html: string): string[][] {
  const start = html.indexOf('id="mainTable"');
  if (start < 0) return [];
  const end = html.indexOf("</table>", start);
  const table = html.slice(start, end < 0 ? undefined : end);
  return table
    .split(/<tr[^>]*>/i)
    .map((row) => [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => textOf(m[1])))
    .map((cells) => {
      // The header row carries the section caption before the first label.
      const i = cells.indexOf(LABELS.product);
      return i > 0 ? cells.slice(i) : cells;
    })
    .filter((cells) => cells.length > 1);
}

/** "1,165.5 CNY /тонн" → { value: 1165.5, currency: "CNY" } */
export function money(raw: string | undefined): { value?: number; currency?: string } {
  if (!raw) return {};
  const m = raw.match(/([\d.,]+)\s*([A-Z]{3})/);
  if (!m) return {};
  const value = Number(m[1].replace(/,/g, ""));
  return { value: Number.isFinite(value) ? value : undefined, currency: m[2] };
}

/** "2 Багц/12800 тонн/" → { lots: 2, tonnes: 12800 } */
export function quantity(raw: string | undefined): { lots?: number; tonnes?: number } {
  if (!raw) return {};
  const lots = raw.match(/(\d+)\s*Багц/i);
  const tonnes = raw.match(/([\d,.]+)\s*тонн/i);
  const t = tonnes ? Number(tonnes[1].replace(/,/g, "")) : undefined;
  return { lots: lots ? Number(lots[1]) : undefined, tonnes: t !== undefined && Number.isFinite(t) ? t : undefined };
}

/** All lots on one trading-day page. Columns without a product code are skipped. */
export function parseTradingDay(html: string, sourceUrl: string): ComexLot[] {
  const rows = new Map(tableRows(html).map(([label, ...values]) => [label, values]));
  const codes = rows.get(LABELS.code) ?? [];
  const at = (label: string, i: number) => rows.get(label)?.[i]?.trim() || undefined;

  const lots: ComexLot[] = [];
  codes.forEach((code, i) => {
    if (!/^[A-Z]\d{2}-\d{8,}$/.test(code)) return;
    const price = money(at(LABELS.price, i));
    const floor = money(at(LABELS.floorPrice, i));
    const total = money(at(LABELS.totalValue, i));
    const qty = quantity(at(LABELS.quantity, i));
    const bidders = Number(at(LABELS.bidders, i));
    lots.push({
      code,
      orderNo: at(LABELS.orderNo, i) ?? "",
      tradeDate: at(LABELS.tradeDate, i) ?? "",
      product: at(LABELS.product, i) ?? "",
      productType: at(LABELS.productType, i) ?? "",
      category: at(LABELS.category, i) ?? "",
      contractType: at(LABELS.contractType, i) ?? "",
      seller: at(LABELS.seller, i) ?? "",
      bidders: Number.isFinite(bidders) ? bidders : undefined,
      currency: price.currency ?? floor.currency ?? total.currency ?? "",
      floorPrice: floor.value,
      price: price.value,
      totalValue: total.value,
      lots: qty.lots,
      tonnes: qty.tonnes,
      specText: at(LABELS.spec, i) ?? "",
      sourceUrl,
    });
  });
  return lots;
}

/** Trading dates linked from a list page, newest first. */
export function parseTradingDates(html: string): string[] {
  const dates = [...html.matchAll(/\/show_trading_infos\/(\d{4}-\d{2}-\d{2})/g)].map((m) => m[1]);
  return [...new Set(dates)].sort().reverse();
}
