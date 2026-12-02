// Deploys TestUSDT + BlackLedger, registers the five parties, funds the relayer,
// and writes an env file the web app reads (DATA_SOURCE=chain).
//
// Usage:
//   DEPLOYER_PRIVATE_KEY=0x… RPC_URL=… node scripts/deploy.mjs [outEnvFile]
// Defaults: RPC_URL = Sepolia publicnode, outEnvFile = .env.local
// Role keys and the treasury key are generated fresh unless already present in outEnvFile.
// Nothing secret is printed.

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createPublicClient, createWalletClient, http, maxUint256, parseUnits } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";

const here = path.dirname(fileURLToPath(import.meta.url));
const contractsOut = path.join(here, "../../contracts/out");
const artifact = (name) => JSON.parse(readFileSync(path.join(contractsOut, `${name}.sol/${name}.json`), "utf8"));

const outFile = path.resolve(process.argv[2] ?? path.join(here, "../.env.local"));
const rpcUrl = process.env.RPC_URL ?? "https://ethereum-sepolia-rpc.publicnode.com";
const deployerKey = process.env.DEPLOYER_PRIVATE_KEY;
if (!deployerKey) throw new Error("DEPLOYER_PRIVATE_KEY is not set");
const explorerTxUrl = process.env.EXPLORER_TX_URL ?? "https://sepolia.etherscan.io/tx/";

// Keep existing role keys so party addresses stay stable across redeploys.
const existing = {};
if (existsSync(outFile)) {
  for (const line of readFileSync(outFile, "utf8").split("\n")) {
    const m = line.match(/^([A-Z_]+)=(.*)$/);
    if (m) existing[m[1]] = m[2];
  }
}
const key = (name) => existing[name] || generatePrivateKey();
const roles = ["EXCHANGE", "MINE", "LAB", "BORDER", "BUYER"];
const ROLE_ENUM = { EXCHANGE: 1, MINE: 2, LAB: 3, BORDER: 4, BUYER: 5 };
const roleKeys = Object.fromEntries(roles.map((r) => [r, key(`ROLE_KEY_${r}`)]));
const treasuryKey = key("TREASURY_PRIVATE_KEY");

const deployer = privateKeyToAccount(deployerKey);
const pub = createPublicClient({ transport: http(rpcUrl), pollingInterval: 1_000 });
const wallet = createWalletClient({ account: deployer, transport: http(rpcUrl) });
const chainId = await pub.getChainId();

const wait = async (hash) => {
  const r = await pub.waitForTransactionReceipt({ hash, timeout: 180_000 });
  if (r.status !== "success") throw new Error(`tx failed: ${hash}`);
  return r;
};

console.log(`chain ${chainId}, deployer ${deployer.address}`);
console.log(`deployer balance: ${(await pub.getBalance({ address: deployer.address })).toString()} wei`);

const usdtArt = artifact("TestUSDT");
const ledgerArt = artifact("BlackLedger");

const usdtRcpt = await wait(
  await wallet.deployContract({ abi: usdtArt.abi, bytecode: usdtArt.bytecode.object, chain: null }),
);
const token = usdtRcpt.contractAddress;
console.log(`TestUSDT    ${token}`);

const treasury = privateKeyToAccount(treasuryKey).address;
const ledgerRcpt = await wait(
  await wallet.deployContract({
    abi: ledgerArt.abi,
    bytecode: ledgerArt.bytecode.object,
    args: [token, treasury],
    chain: null,
  }),
);
const ledger = ledgerRcpt.contractAddress;
console.log(`BlackLedger ${ledger} (block ${ledgerRcpt.blockNumber})`);

let nonce = await pub.getTransactionCount({ address: deployer.address, blockTag: "pending" });
const sent = [];
for (const r of roles) {
  const addr = privateKeyToAccount(roleKeys[r]).address;
  sent.push(
    await wallet.writeContract({
      address: ledger,
      abi: ledgerArt.abi,
      functionName: "setParty",
      args: [addr, ROLE_ENUM[r]],
      chain: null,
      nonce: nonce++,
    }),
  );
}
// The relayer (deployer) acts as the exchange settlement account that funds each escrow.
sent.push(
  await wallet.writeContract({
    address: token,
    abi: usdtArt.abi,
    functionName: "mint",
    args: [deployer.address, parseUnits("100000000", 6)],
    chain: null,
    nonce: nonce++,
  }),
);
sent.push(
  await wallet.writeContract({
    address: token,
    abi: usdtArt.abi,
    functionName: "approve",
    args: [ledger, maxUint256],
    chain: null,
    nonce: nonce++,
  }),
);
for (const h of sent) await wait(h);
console.log("parties registered, relayer funded and approved");

const env = [
  "# Written by scripts/deploy.mjs. Test-only keys; never put real funds here.",
  "DATA_SOURCE=chain",
  `RPC_URL=${rpcUrl}`,
  `CHAIN_ID=${chainId}`,
  `EXPLORER_TX_URL=${explorerTxUrl}`,
  `LEDGER_ADDRESS=${ledger}`,
  `TOKEN_ADDRESS=${token}`,
  `DEPLOY_BLOCK=${ledgerRcpt.blockNumber}`,
  `RELAYER_PRIVATE_KEY=${deployerKey}`,
  `TREASURY_PRIVATE_KEY=${treasuryKey}`,
  ...roles.map((r) => `ROLE_KEY_${r}=${roleKeys[r]}`),
  "",
].join("\n");
writeFileSync(outFile, env, { mode: 0o600 });
console.log(`wrote ${outFile}`);
