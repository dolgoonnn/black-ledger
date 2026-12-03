// Where the demo lots live between requests.
//
// On Vercel every route and page runs as its own function with its own memory, so state kept in
// a module variable is not shared: an upload in one function is invisible to the decision in
// another. With Upstash configured the lots live in one Redis key every function reads; without
// it (local dev, tests) they stay in this process.

import { Redis } from "@upstash/redis";
import type { Lot } from "./domain/types";

export interface LotStore {
  readonly kind: "memory" | "redis";
  /** Undefined when nothing has been saved yet. */
  load(): Promise<Lot[] | undefined>;
  save(lots: Lot[]): Promise<void>;
}

/** Light shape check: enough to reject a foreign or corrupted value, not a full schema. */
export function isLotList(v: unknown): v is Lot[] {
  return (
    Array.isArray(v) &&
    v.every((l: unknown) => {
      if (typeof l !== "object" || l === null) return false;
      const { terms, docs, events } = l as Record<string, unknown>;
      return (
        typeof terms === "object" && terms !== null && typeof (terms as Record<string, unknown>).lotId === "string" &&
        typeof docs === "object" && docs !== null &&
        Array.isArray(events)
      );
    })
  );
}

/** Process-local. Round-trips through JSON so it behaves like the Redis store (no shared references). */
export class MemoryStore implements LotStore {
  readonly kind = "memory";
  private json?: string;

  async load(): Promise<Lot[] | undefined> {
    if (this.json === undefined) return undefined;
    const v: unknown = JSON.parse(this.json);
    return isLotList(v) ? v : undefined;
  }

  async save(lots: Lot[]): Promise<void> {
    this.json = JSON.stringify(lots);
  }
}

export class RedisStore implements LotStore {
  readonly kind = "redis";

  constructor(
    private readonly redis: Redis,
    private readonly key = "black-ledger:demo-lots:v1",
  ) {}

  async load(): Promise<Lot[] | undefined> {
    const v: unknown = await this.redis.get(this.key);
    return isLotList(v) ? v : undefined;
  }

  async save(lots: Lot[]): Promise<void> {
    await this.redis.set(this.key, lots);
  }
}

export function storeFromEnv(env: Record<string, string | undefined> = process.env): LotStore {
  const url = env.UPSTASH_REDIS_REST_URL;
  const token = env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? new RedisStore(new Redis({ url, token })) : new MemoryStore();
}
