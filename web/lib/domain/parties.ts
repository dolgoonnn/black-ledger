import { keccak256, toHex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import type { Hex, Party, Role } from "./types";

export const ROLES: readonly Role[] = ["exchange", "mine", "lab", "border", "buyer"];

// Display names are generic on purpose: the demo must not name real companies.
import { PARTY_NAME } from "./labels";
export { PARTY_NAME, ROLE_LABEL } from "./labels";

export type RoleKeys = Record<Role, Hex>;

/** Deterministic keys for mock mode only. Never used on a public chain. */
export function mockRoleKeys(): RoleKeys {
  const k = (r: Role) => keccak256(toHex(`black-ledger:mock:${r}`));
  return { exchange: k("exchange"), mine: k("mine"), lab: k("lab"), border: k("border"), buyer: k("buyer") };
}

export function partiesFromKeys(keys: RoleKeys): Record<Role, Party> {
  const p = (role: Role): Party => ({ role, name: PARTY_NAME[role], address: privateKeyToAccount(keys[role]).address });
  return { exchange: p("exchange"), mine: p("mine"), lab: p("lab"), border: p("border"), buyer: p("buyer") };
}
