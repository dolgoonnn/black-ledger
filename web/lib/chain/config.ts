import { privateKeyToAccount } from "viem/accounts";
import type { Hex, Role } from "../domain/types";
import type { RoleKeys } from "../domain/parties";

export interface ChainConfig {
  rpcUrl: string;
  chainId: number;
  explorerTxUrl: string; // prefix, e.g. https://sepolia.etherscan.io/tx/
  ledger: Hex;
  token: Hex;
  deployBlock: bigint;
  relayerKey: Hex;
  roleKeys: RoleKeys;
  dataDir: string;
}

function req(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`${name} is not set (see web/.env.example; run scripts/deploy.mjs)`);
  return v;
}

const hex = (name: string): Hex => {
  const v = req(name);
  if (!/^0x[0-9a-fA-F]+$/.test(v)) throw new Error(`${name} must be 0x-hex`);
  return v as Hex;
};

const ROLE_ENV: Record<Role, string> = {
  exchange: "ROLE_KEY_EXCHANGE",
  mine: "ROLE_KEY_MINE",
  lab: "ROLE_KEY_LAB",
  border: "ROLE_KEY_BORDER",
  buyer: "ROLE_KEY_BUYER",
};

export function loadChainConfig(): ChainConfig {
  const roleKeys = Object.fromEntries(
    (Object.keys(ROLE_ENV) as Role[]).map((r) => [r, hex(ROLE_ENV[r])]),
  ) as RoleKeys;
  const cfg: ChainConfig = {
    rpcUrl: req("RPC_URL"),
    chainId: Number(req("CHAIN_ID")),
    explorerTxUrl: process.env.EXPLORER_TX_URL ?? "https://sepolia.etherscan.io/tx/",
    ledger: hex("LEDGER_ADDRESS"),
    token: hex("TOKEN_ADDRESS"),
    deployBlock: BigInt(req("DEPLOY_BLOCK")),
    relayerKey: hex("RELAYER_PRIVATE_KEY"),
    roleKeys,
    dataDir: process.env.DATA_DIR ?? ".data",
  };
  // Fail fast on malformed keys.
  privateKeyToAccount(cfg.relayerKey);
  return cfg;
}
