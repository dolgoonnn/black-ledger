// The exchange's whole public trading history, as one queryable set.
// A snapshot of every past report (scripts/comex-snapshot.mjs) is merged with the live feed, so
// any trade code ever published resolves, and seller / month / signal views cover all of it.
// Everything here is computed from what MSE published. Nothing is inferred about delivery.

import raw from "../fixtures/comex-history.json";
import { recentComexLots } from "./client";
import { mergeTrades } from "./analytics";
import { COMEX_ORIGIN, type ComexLot } from "./parse";

type Stored = Omit<ComexLot, "sourceUrl">;

interface Snapshot {
  fetchedAt: string;
  days: Record<string, Stored[]>;
}

function isSnapshot(v: unknown): v is Snapshot {
  if (typeof v !== "object" || v === null) return false;
  const s = v as { fetchedAt?: unknown; days?: unknown };
  return typeof s.fetchedAt === "string" && typeof s.days === "object" && s.days !== null;
}

const data: unknown = raw;
const snapshot: Snapshot = isSnapshot(data) ? data : { fetchedAt: "", days: {} };

export const sourceUrlOf = (date: string) => `${COMEX_ORIGIN}/show_trading_infos/${date}`;

function snapshotTrades(): ComexLot[] {
  return Object.entries(snapshot.days).flatMap(([date, lots]) => lots.map((l) => ({ ...l, sourceUrl: sourceUrlOf(date) })));
}

export interface History {
  trades: ComexLot[];
  snapshotAt: string;
  liveAt: string;
  liveError?: string;
}

export async function allTrades(): Promise<History> {
  const live = await recentComexLots(10);
  return { trades: mergeTrades(snapshotTrades(), live.lots), snapshotAt: snapshot.fetchedAt, liveAt: live.fetchedAt, liveError: live.error };
}

