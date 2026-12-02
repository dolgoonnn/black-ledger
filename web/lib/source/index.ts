import { ChainSource } from "./chain";
import { MockSource } from "./mock";
import type { LedgerSource } from "./types";

// One instance per server process. Kept on globalThis so Next dev hot reload
// doesn't wipe the mock state on every file save.
const g = globalThis as unknown as { __ledgerSource?: LedgerSource };

export function getSource(): LedgerSource {
  if (g.__ledgerSource) return g.__ledgerSource;
  const kind = process.env.DATA_SOURCE ?? "mock";
  if (kind === "chain") {
    g.__ledgerSource = new ChainSource();
  } else if (kind === "mock") {
    g.__ledgerSource = new MockSource({ delayMs: Number(process.env.MOCK_DELAY_MS ?? 1500) });
  } else {
    throw new Error(`Unknown DATA_SOURCE=${kind}. Use "mock" or "chain".`);
  }
  return g.__ledgerSource;
}

export { LedgerError } from "./types";
export type { LedgerSource, StepInput, DocumentUpload } from "./types";
