import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { MockNotary } from "./notary/mock";
import { AppError, LedgerService } from "./service";
import { MemoryStore, isLotList, storeFromEnv } from "./store";
import type { Slot } from "./domain/types";

const NOW = new Date("2026-12-03T04:00:00Z");
const file = (name: string) => ({ name, bytes: new Uint8Array(readFileSync(join(__dirname, "..", "public", "samples", name))) });
const make = () => new LedgerService(new MockNotary(() => NOW), () => NOW);

async function expectError(p: Promise<unknown> | (() => unknown), code: string) {
  try {
    await (typeof p === "function" ? p() : p);
  } catch (e) {
    expect(e).toBeInstanceOf(AppError);
    expect((e as AppError).code).toBe(code);
    return;
  }
  throw new Error(`expected ${code}`);
}

describe("LedgerService demo flow", () => {
  it("upload four files → mismatch → hold → sealed → verifiable", async () => {
    const s = make();
    const id = "CO-26-1187";
    for (const slot of ["terminal", "lab", "customs", "buyer"] as Slot[]) await s.addDocument(id, slot, file(`${id}-${slot}.pdf`));
    const before = await s.getLot(id);
    expect(before.status).toBe("mismatch");
    expect(before.reconciliation.recommendation).toBe("hold");

    await expectError(s.decide(id, "release", "x"), "VALIDATION");
    const after = await s.decide(id, "hold", "Жингийн зөрүү тайлбаргүй");
    expect(after.status).toBe("held");
    expect(after.decision?.seal?.network).toBe("mock");
    expect(after.decision?.documents).toHaveLength(4);

    const ok = await s.verify(file(`${id}-customs.pdf`).bytes);
    expect(ok.document?.slot).toBe("customs");
    expect(ok.onChain?.recordHash).toBe(after.decision?.recordHash);

    const altered = await s.verify(file(`${id}-customs-ZASVARLASAN.pdf`).bytes);
    expect(altered.document).toBeUndefined();
    expect(altered.onChain).toBeUndefined();

    const pub = await s.publicRecord(after.decision!.recordHash);
    expect(pub.onChain?.lotId).toBe(id);
  });

  it("rejects wrong slot, wrong lot, duplicates and changes after sealing", async () => {
    const s = make();
    await expectError(() => s.addDocument("CO-26-1187", "terminal", file("CO-26-1187-customs.pdf")), "VALIDATION");
    await expectError(() => s.addDocument("CO-26-1187", "customs", file("CO-26-1184-customs.pdf")), "VALIDATION");
    await s.addDocument("CO-26-1190", "customs", file("CO-26-1190-customs.pdf"));
    await expectError(() => s.addDocument("CO-26-1190", "buyer", file("CO-26-1190-customs.pdf")), "VALIDATION");
    const unknown = { name: "x.pdf", bytes: new TextEncoder().encode("same unknown scan") };
    await s.addDocument("CO-26-1190", "buyer", unknown, { weightT: 6389 });
    await expectError(() => s.addDocument("CO-26-1187", "buyer", unknown, { weightT: 6389 }), "CONFLICT");

    await s.decide("CO-26-1184", "release", "Бүх жин хүлцэлд багтсан");
    await expectError(s.decide("CO-26-1184", "hold", "x"), "CONFLICT");
    await expectError(() => s.removeDocument("CO-26-1184", "buyer"), "CONFLICT");
  });

  it("unknown file needs manual weight and is flagged", async () => {
    const s = make();
    const f = { name: "scan.jpg", bytes: new TextEncoder().encode("not a sample") };
    await expectError(() => s.addDocument("CO-26-1190", "customs", f), "NEEDS_MANUAL");
    const v = await s.addDocument("CO-26-1190", "customs", f, { weightT: 6390 });
    expect(v.docs.customs?.extraction).toBe("manual");
    expect(v.reconciliation.findings.some((x) => x.code === "MANUAL_ENTRY")).toBe(true);
  });

  it("missing lot is NOT_FOUND; empty reason is VALIDATION", async () => {
    const s = make();
    await expectError(() => s.getLot("NOPE"), "NOT_FOUND");
    await expectError(s.decide("CO-26-1184", "release", "  "), "VALIDATION");
  });

  it("two service instances sharing one store see each other's changes (one Vercel function each)", async () => {
    const store = new MemoryStore();
    const notary = new MockNotary(() => NOW);
    const upload = new LedgerService(notary, () => NOW, store);
    const decide = new LedgerService(notary, () => NOW, store);
    const page = new LedgerService(notary, () => NOW, store);
    const id = "CO-26-1187";
    for (const slot of ["terminal", "lab", "customs", "buyer"] as Slot[]) await upload.addDocument(id, slot, file(`${id}-${slot}.pdf`));

    expect(Object.keys((await page.getLot(id)).docs)).toHaveLength(4);
    const held = await decide.decide(id, "hold", "Жингийн зөрүү тайлбаргүй");
    expect(held.status).toBe("held");
    expect((await page.getLot(id)).decision?.recordHash).toBe(held.decision?.recordHash);
    expect((await page.verify(file(`${id}-customs.pdf`).bytes)).document?.lotId).toBe(id);

    await expectError(upload.decide(id, "hold", "x"), "CONFLICT");
    await page.reset();
    expect(Object.keys((await decide.getLot(id)).docs)).toHaveLength(0);
  });

  it("a decision does not overwrite changes to other lots made while sealing", async () => {
    const store = new MemoryStore();
    let release: () => void = () => {};
    const gate = new Promise<void>((r) => (release = r));
    const inner = new MockNotary(() => NOW);
    const slow = Object.assign(Object.create(inner), { seal: async (...a: Parameters<MockNotary["seal"]>) => (await gate, inner.seal(...a)) });
    const a = new LedgerService(slow, () => NOW, store);
    const b = new LedgerService(inner, () => NOW, store);

    const pending = a.decide("CO-26-1184", "release", "Бүх жин хүлцэлд багтсан");
    await b.addDocument("CO-26-1187", "terminal", file("CO-26-1187-terminal.pdf"));
    release();
    await pending;

    expect((await b.getLot("CO-26-1187")).docs.terminal).toBeDefined();
    expect((await b.getLot("CO-26-1184")).status).toBe("released");
  });
});

describe("store", () => {
  it("falls back to memory without Upstash env, uses Redis with it", () => {
    expect(storeFromEnv({}).kind).toBe("memory");
    expect(storeFromEnv({ UPSTASH_REDIS_REST_URL: "https://x.upstash.io", UPSTASH_REDIS_REST_TOKEN: "t" }).kind).toBe("redis");
  });

  it("rejects values that are not a lot list", () => {
    expect(isLotList(null)).toBe(false);
    expect(isLotList([{ terms: {} }])).toBe(false);
    expect(isLotList([{ terms: { lotId: "X" }, docs: {}, events: [] }])).toBe(true);
  });
});
