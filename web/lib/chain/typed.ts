// EIP-712 definitions. Must match the TYPEHASH constants in contracts/src/BlackLedger.sol.
import type { Hex, StepKey } from "../domain/types";

export const domain = (chainId: number, verifyingContract: Hex) =>
  ({ name: "BlackLedger", version: "1", chainId, verifyingContract }) as const;

const SPEC = [
  { name: "ashMax", type: "uint32" },
  { name: "sulfurMax", type: "uint32" },
  { name: "moistureMax", type: "uint32" },
  { name: "calorificMin", type: "uint32" },
  { name: "cokingMin", type: "uint32" },
] as const;

export const tradeTypes = {
  Trade: [
    { name: "lotId", type: "bytes32" },
    { name: "seller", type: "address" },
    { name: "buyer", type: "address" },
    { name: "quantityKg", type: "uint64" },
    { name: "priceMicroPerT", type: "uint128" },
    { name: "spec", type: "Spec" },
    { name: "docHash", type: "bytes32" },
  ],
  Spec: SPEC,
} as const;

export const weightTypes = {
  Weight: [
    { name: "lotId", type: "bytes32" },
    { name: "step", type: "uint8" },
    { name: "kg", type: "uint64" },
    { name: "docHash", type: "bytes32" },
  ],
} as const;

export const assayTypes = {
  Assay: [
    { name: "lotId", type: "bytes32" },
    { name: "ash", type: "uint32" },
    { name: "sulfur", type: "uint32" },
    { name: "moisture", type: "uint32" },
    { name: "calorific", type: "uint32" },
    { name: "coking", type: "uint32" },
    { name: "docHash", type: "bytes32" },
  ],
} as const;

/** Solidity enum BlackLedger.Step */
export const STEP_NUM = { trade: 1, load: 2, assay: 3, border: 4, receive: 5 } as const satisfies Partial<
  Record<StepKey, number>
>;

export const STEP_FROM_NUM: Record<number, Exclude<StepKey, "settle">> = {
  1: "trade",
  2: "load",
  3: "assay",
  4: "border",
  5: "receive",
};

/** Solidity enum BlackLedger.Status */
export const STATUS = { None: 0, InProgress: 1, Paid: 2, Held: 3 } as const;

export const ZERO_HASH: Hex = "0x0000000000000000000000000000000000000000000000000000000000000000";
