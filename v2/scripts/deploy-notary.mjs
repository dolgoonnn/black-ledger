// Deploys contracts/src/LotNotary.sol and prints the env lines for v2/.env.local.
//
//   cd contracts && forge build && cd ../v2
//   RPC_URL=… RELAYER_PRIVATE_KEY=0x… node scripts/deploy-notary.mjs
//
// The relayer becomes the notary operator (the only address allowed to seal).

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createPublicClient, createWalletClient, http } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { foundry, sepolia } from "viem/chains";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const artifact = JSON.parse(readFileSync(join(root, "contracts", "out", "LotNotary.sol", "LotNotary.json"), "utf8"));

const rpc = process.env.RPC_URL;
const key = process.env.RELAYER_PRIVATE_KEY;
if (!rpc || !key) throw new Error("RPC_URL and RELAYER_PRIVATE_KEY are required");

const pub = createPublicClient({ transport: http(rpc) });
const chainId = await pub.getChainId();
const chain = chainId === foundry.id ? foundry : sepolia;
if (chainId !== chain.id) throw new Error(`unsupported chain ${chainId}`);

const account = privateKeyToAccount(key);
const wallet = createWalletClient({ chain, transport: http(rpc), account });
const hash = await wallet.deployContract({ abi: artifact.abi, bytecode: artifact.bytecode.object, args: [account.address] });
const receipt = await pub.waitForTransactionReceipt({ hash });
if (!receipt.contractAddress) throw new Error("deploy failed");

console.log(`NOTARY_MODE=chain`);
console.log(`CHAIN_ID=${chainId}`);
console.log(`NOTARY_ADDRESS=${receipt.contractAddress}`);
console.log(`NOTARY_DEPLOY_BLOCK=${receipt.blockNumber}`);
