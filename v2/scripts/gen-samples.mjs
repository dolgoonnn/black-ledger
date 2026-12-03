// Generates the demo's sample documents (PDF) and their fixture table.
//
//   node scripts/gen-samples.mjs
//
// Output:
//   public/samples/<lot>-<slot>.pdf   files the officer uploads in the demo
//   lib/fixtures/samples.json         hash -> fields, standing in for OCR in production
//
// The PDFs are rendered once with headless Chrome and committed. Re-running changes the file
// hashes (Chrome stamps a creation date), so re-run only when the documents change.

import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { keccak256 } from "viem";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const CHROME = process.env.CHROME_BIN ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const ISSUER = {
  terminal: "Итгэмжлэгдсэн терминал №2 (Гашуунсухайт)",
  lab: "Биржийн итгэмжлэгдсэн лаборатори",
  customs: "Гашуунсухайт боомтын гаалийн хяналтын бүс",
  buyer: "Худалдан авагч Б (БНХАУ) · Ганцмод",
};

const SOURCE = { terminal: "scale", lab: "paper", customs: "paper", buyer: "paper" };

/** Every lot's documents. `tampered` makes an altered copy for the verify demo. */
const LOTS = [
  {
    lotId: "CO-26-1184",
    date: "2026-11-24",
    terminal: 6400.0,
    customs: 6392.4,
    buyer: 6388.1,
    quality: { ash: 10.1, sulfur: 0.62, moisture: 8.1, calorific: 7210, coking: 82 },
  },
  {
    lotId: "CO-26-1187",
    date: "2026-11-27",
    terminal: 6400.0,
    customs: 6208.0,
    buyer: 6203.5,
    quality: { ash: 10.3, sulfur: 0.66, moisture: 8.4, calorific: 7160, coking: 80 },
    tampered: { slot: "customs", weight: 6308.0 },
  },
  {
    lotId: "CO-26-1190",
    date: "2026-11-27",
    terminal: 6400.0,
    customs: 6391.0,
    buyer: 6389.2,
    quality: { ash: 9.8, sulfur: 0.58, moisture: 7.9, calorific: 7260, coking: 84 },
  },
  {
    lotId: "CO-26-1192",
    date: "2026-11-29",
    terminal: 6400.0,
    customs: 6397.2,
    buyer: 6395.0,
    quality: { ash: 11.2, sulfur: 0.71, moisture: 8.6, calorific: 7080, coking: 78 },
  },
];

const fmt = (n, d = 2) => n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });

function docNo(slot, lot) {
  const n = lot.lotId.slice(-4);
  return { terminal: `ЖА-${n}-02`, lab: `СШ-26/${n}`, customs: `ГМ-2611-${n}`, buyer: `ХА-${n}` }[slot];
}

const css = `
  @page { size: A4; margin: 18mm 16mm; }
  * { box-sizing: border-box; }
  body { font-family: "Helvetica Neue", Arial, sans-serif; color: #1b1f27; font-size: 11.5pt; }
  .top { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #1b1f27; padding-bottom: 10px; }
  .org { font-weight: 700; font-size: 12.5pt; max-width: 60%; }
  .meta { text-align: right; font-size: 10pt; line-height: 1.5; }
  h1 { font-size: 15pt; text-align: center; margin: 22px 0 4px; letter-spacing: .02em; }
  .sub { text-align: center; color: #555; font-size: 10pt; margin-bottom: 18px; }
  table { width: 100%; border-collapse: collapse; margin-top: 8px; }
  th, td { border: 1px solid #9aa0ab; padding: 7px 9px; text-align: left; font-size: 10.5pt; }
  th { background: #eef0f4; width: 45%; font-weight: 600; }
  td.num { font-family: "Courier New", monospace; font-size: 11pt; }
  .big td.num { font-size: 13pt; font-weight: 700; }
  .note { font-size: 9.5pt; color: #444; margin-top: 14px; line-height: 1.5; }
  .sign { display: flex; justify-content: space-between; margin-top: 46px; align-items: flex-end; }
  .line { border-top: 1px solid #1b1f27; width: 220px; padding-top: 4px; font-size: 9.5pt; }
  .stamp { width: 118px; height: 118px; border: 3px double #2c4fb5; border-radius: 50%; color: #2c4fb5; display: flex; align-items: center; justify-content: center; text-align: center; font-size: 8.5pt; font-weight: 700; transform: rotate(-12deg); padding: 10px; opacity: .85; }
  .foot { position: fixed; bottom: 0; left: 0; right: 0; font-size: 8pt; color: #777; border-top: 1px solid #ccc; padding-top: 4px; }
`;

function page({ org, meta, title, sub, rows, note, stamp, signer }) {
  const tr = rows.map(([k, v, cls]) => `<tr class="${cls ?? ""}"><th>${k}</th><td class="num">${v}</td></tr>`).join("");
  return `<!doctype html><html lang="mn"><head><meta charset="utf-8"><style>${css}</style></head><body>
    <div class="top"><div class="org">${org}</div><div class="meta">${meta.join("<br>")}</div></div>
    <h1>${title}</h1><div class="sub">${sub}</div>
    <table>${tr}</table>
    ${note ? `<p class="note">${note}</p>` : ""}
    <div class="sign"><div class="line">${signer}</div><div class="stamp">${stamp}</div></div>
    <div class="foot">Black Ledger демо баримт. Бодит байгууллагын баримт биш.</div>
  </body></html>`;
}

function html(slot, lot, weightOverride) {
  const no = docNo(slot, lot);
  const w = weightOverride ?? lot[slot];
  const common = [`Дугаар: ${no}`, `Огноо: ${lot.date}`, `Лот: ${lot.lotId}`];
  if (slot === "terminal") {
    return page({
      org: ISSUER.terminal,
      meta: common,
      title: "ЖИНГИЙН АКТ",
      sub: "Нүүрс ачилтын үеийн жин (МХБ журам 7.19)",
      rows: [
        ["Бүтээгдэхүүн", "Коксжих нүүрс, баяжмал"],
        ["Биржийн гэрээ", `МХБ-${lot.lotId}`],
        ["Худалдагч", "Худалдагч А"],
        ["Тээврийн хэрэгсэл", "AGV чингэлэг, 98 тээвэр"],
        ["Хүлээн авсан жин (тн)", fmt(lot.terminal + 12.4)],
        ["Ачилтын жин, нийт (тн)", fmt(w), "big"],
        ["Жинлүүрийн баталгаажуулалт", "СХЗГ гэрчилгээ №ЖБ-0417, 2026-03-02"],
      ],
      note: "Жинг итгэмжлэгдсэн терминалын автомат жинлүүрээр тээвэр тус бүрээр хэмжиж нэгтгэв.",
      stamp: "ТЕРМИНАЛ №2<br>ЖИН ХЭМЖИЛ",
      signer: "Жингийн мастер",
    });
  }
  if (slot === "lab") {
    const q = lot.quality;
    return page({
      org: ISSUER.lab,
      meta: common,
      title: "СОРИЛТЫН ДҮНГИЙН ХУУДАС",
      sub: "MNS 6457:2023 · МХБ журам 7.20–7.21",
      rows: [
        ["Дээж авсан огноо", lot.date],
        ["Дээжийн дугаар", `${lot.lotId}-S1`],
        ["Үнслэг Ad, %", fmt(q.ash)],
        ["Нийт хүхэр St,d, %", fmt(q.sulfur)],
        ["Нийт чийг Mt, %", fmt(q.moisture)],
        ["Илчлэг Qnet, ккал/кг", fmt(q.calorific, 0)],
        ["Коксжих чадвар G", fmt(q.coking, 0)],
      ],
      note: "Сорилтыг MNS ISO 1171, MNS ISO 334, MNS ISO 589, MNS ISO 1928 стандартын дагуу гүйцэтгэв.",
      stamp: "ИТГЭМЖЛЭГДСЭН<br>ЛАБОРАТОРИ",
      signer: "Шинжээч",
    });
  }
  if (slot === "customs") {
    return page({
      org: ISSUER.customs,
      meta: common,
      title: "ГААЛИЙН МЭДҮҮЛГИЙН ХУУЛБАР",
      sub: "Экспорт · барааны хэсэг",
      rows: [
        ["Мэдүүлэгч", "Худалдагч А"],
        ["Барааны код (HS)", "2701.12"],
        ["Барааны тодорхойлолт", "Коксжих нүүрс, баяжмал"],
        ["Гарал үүсэл", "Монгол Улс"],
        ["Хүлээн авагч улс", "БНХАУ"],
        ["Цэвэр жин (тн)", fmt(w), "big"],
        ["Гаалийн бүрдүүлэлт", "Дууссан"],
      ],
      stamp: "ГААЛЬ<br>ГАШУУНСУХАЙТ",
      signer: "Гаалийн улсын байцаагч",
    });
  }
  return page({
    org: ISSUER.buyer,
    meta: common,
    title: "ХҮЛЭЭН АВАЛТЫН АКТ",
    sub: "Худалдан авагчийн талд хүлээн авсан жин",
    rows: [
      ["Биржийн гэрээ", `МХБ-${lot.lotId}`],
      ["Нийлүүлэх нөхцөл", "DAP Гашуунсухайт"],
      ["Хүлээн авсан цэг", "Ганцмод боомт"],
      ["Хүлээн авсан жин (тн)", fmt(w), "big"],
      ["Тайлбар", "Гомдолгүй хүлээн авав"],
    ],
    stamp: "ХУДАЛДАН<br>АВАГЧ Б",
    signer: "Хүлээн авсан ажилтан",
  });
}

const tmp = mkdtempSync(join(tmpdir(), "bl-samples-"));
const outDir = join(root, "public", "samples");
mkdirSync(outDir, { recursive: true });
mkdirSync(join(root, "lib", "fixtures"), { recursive: true });

function render(name, content) {
  const src = join(tmp, `${name}.html`);
  const dst = join(outDir, `${name}.pdf`);
  writeFileSync(src, content);
  execFileSync(CHROME, ["--headless=new", "--disable-gpu", "--no-pdf-header-footer", `--print-to-pdf=${dst}`, `file://${src}`], {
    stdio: "ignore",
  });
  return keccak256(readFileSync(dst));
}

const fixtures = [];
for (const lot of LOTS) {
  for (const slot of ["terminal", "lab", "customs", "buyer"]) {
    const name = `${lot.lotId}-${slot}`;
    const hash = render(name, html(slot, lot));
    fixtures.push({
      hash,
      lotId: lot.lotId,
      slot,
      fileName: `${name}.pdf`,
      issuer: ISSUER[slot],
      docNo: docNo(slot, lot),
      issuedAt: lot.date,
      source: SOURCE[slot],
      ...(slot === "lab" ? { quality: lot.quality } : { weightT: lot[slot] }),
    });
    console.log(name, hash);
  }
  if (lot.tampered) {
    const name = `${lot.lotId}-${lot.tampered.slot}-ZASVARLASAN`;
    render(name, html(lot.tampered.slot, lot, lot.tampered.weight));
    console.log(name, "(not in fixtures: altered copy for the verify demo)");
  }
}

writeFileSync(join(root, "lib", "fixtures", "samples.json"), JSON.stringify(fixtures, null, 2) + "\n");
console.log(`wrote ${fixtures.length} fixtures`);
