import { createPublicClient, createWalletClient, http, parseAbi, parseAbiItem, type Chain } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { foundry, sepolia } from "viem/chains";
import type { Hex, SealProof } from "../domain/types";
import { ACTION_CODE, CODE_ACTION, type ChainRecord, type Notary } from "./types";

export const NOTARY_ABI = parseAbi([
  "function seal(bytes32 recordHash, string lotId, uint8 decision, bytes32[] documentHashes)",
  "function sealOf(bytes32 recordHash) view returns (uint64 sealedAt, uint8 decision, string lotId)",
  "event RecordSealed(bytes32 indexed recordHash, string lotId, uint8 decision, uint256 documentCount)",
  "event DocumentSealed(bytes32 indexed documentHash, bytes32 indexed recordHash)",
]);
const DOCUMENT_SEALED = parseAbiItem("event DocumentSealed(bytes32 indexed documentHash, bytes32 indexed recordHash)");

export interface ChainNotaryConfig {
  rpcUrl: string;
  chainId: number;
  address: Hex;
  deployBlock: bigint;
  relayerKey: Hex;
  explorerTxUrl: string;
}

function req(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`${name} is not set (see v2/.env.example)`);
  return v;
}
const hex = (name: string): Hex => {
  const v = req(name);
  if (!/^0x[0-9a-fA-F]+$/.test(v)) throw new Error(`${name} must be 0x-hex`);
  return v as Hex;
};

export function chainConfigFromEnv(): ChainNotaryConfig {
  return {
    rpcUrl: req("RPC_URL"),
    chainId: Number(process.env.CHAIN_ID ?? sepolia.id),
    address: hex("NOTARY_ADDRESS"),
    deployBlock: BigInt(req("NOTARY_DEPLOY_BLOCK")),
    relayerKey: hex("RELAYER_PRIVATE_KEY"),
    explorerTxUrl: process.env.EXPLORER_TX_URL ?? "https://sepolia.etherscan.io/tx/",
  };
}

const LOG_RANGE = 40_000n; // stay under public RPC getLogs limits

/** LotNotary on Sepolia. The exchange's relayer pays gas; nobody else needs a wallet. */
export class ChainNotary implements Notary {
  readonly network = "sepolia" as const;
  private readonly chain: Chain;
  private readonly pub;
  private readonly wallet;

  constructor(private readonly cfg: ChainNotaryConfig) {
    // Sepolia in the demo; a local anvil (foundry) chain in the integration test.
    this.chain = cfg.chainId === foundry.id ? foundry : sepolia;
    const transport = http(cfg.rpcUrl);
    this.pub = createPublicClient({ chain: this.chain, transport });
    this.wallet = createWalletClient({ chain: this.chain, transport, account: privateKeyToAccount(cfg.relayerKey) });
  }

  private url(tx: Hex) {
    return `${this.cfg.explorerTxUrl}${tx}`;
  }

  async seal({ recordHash, lotId, action, documentHashes }: Parameters<Notary["seal"]>[0]): Promise<SealProof> {
    const txHash = await this.wallet.writeContract({
      address: this.cfg.address,
      abi: NOTARY_ABI,
      functionName: "seal",
      args: [recordHash, lotId, ACTION_CODE[action], documentHashes],
    });
    const receipt = await this.pub.waitForTransactionReceipt({ hash: txHash, timeout: 90_000 });
    if (receipt.status !== "success") throw new Error(`seal reverted: ${txHash}`);
    const block = await this.pub.getBlock({ blockNumber: receipt.blockNumber });
    return {
      network: this.network,
      txHash,
      explorerUrl: this.url(txHash),
      blockNumber: receipt.blockNumber.toString(),
      sealedAt: new Date(Number(block.timestamp) * 1000).toISOString(),
    };
  }

  async findRecord(recordHash: Hex): Promise<ChainRecord | undefined> {
    const [sealedAt, decision, lotId] = await this.pub.readContract({
      address: this.cfg.address,
      abi: NOTARY_ABI,
      functionName: "sealOf",
      args: [recordHash],
    });
    if (sealedAt === 0n) return undefined;
    const tx = await this.txOf(recordHash);
    return {
      recordHash,
      lotId,
      action: CODE_ACTION[decision],
      sealedAt: new Date(Number(sealedAt) * 1000).toISOString(),
      txHash: tx ?? ("0x" as Hex),
      explorerUrl: tx ? this.url(tx) : undefined,
    };
  }

  async findDocument(documentHash: Hex): Promise<ChainRecord | undefined> {
    const logs = await this.logs({ documentHash });
    const first = logs[0];
    if (!first?.args.recordHash) return undefined;
    return this.findRecord(first.args.recordHash);
  }

  private async txOf(recordHash: Hex): Promise<Hex | undefined> {
    const logs = await this.logs({ recordHash });
    return logs[0]?.transactionHash ?? undefined;
  }

  private async logs(args: { documentHash?: Hex; recordHash?: Hex }) {
    const latest = await this.pub.getBlockNumber();
    for (let from = this.cfg.deployBlock; from <= latest; from += LOG_RANGE) {
      const to = from + LOG_RANGE - 1n > latest ? latest : from + LOG_RANGE - 1n;
      const found = await this.pub.getLogs({ address: this.cfg.address, event: DOCUMENT_SEALED, args, fromBlock: from, toBlock: to });
      if (found.length) return found;
    }
    return [];
  }
}
