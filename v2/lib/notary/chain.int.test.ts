// Runs only against a local anvil: ANVIL_RPC=http://127.0.0.1:8545 NOTARY_ADDRESS=0x… NOTARY_DEPLOY_BLOCK=… npx vitest run chain.int
import { describe, expect, it } from "vitest";
import { keccak256, toHex } from "viem";
import { foundry } from "viem/chains";
import { ChainNotary } from "./chain";
import type { Hex } from "../domain/types";

const rpc = process.env.ANVIL_RPC;
// anvil's well-known first dev account; never holds real funds.
const ANVIL_KEY = "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80";

describe.skipIf(!rpc)("ChainNotary on anvil", () => {
  const notary = () =>
    new ChainNotary({
      rpcUrl: rpc!,
      chainId: foundry.id,
      address: process.env.NOTARY_ADDRESS as Hex,
      deployBlock: BigInt(process.env.NOTARY_DEPLOY_BLOCK ?? "0"),
      relayerKey: ANVIL_KEY,
      explorerTxUrl: "http://anvil/tx/",
    });

  it("seals, then finds the record and each document independently", async () => {
    const n = notary();
    const recordHash = keccak256(toHex(`record-${Date.now()}`));
    const docs: Hex[] = [keccak256(toHex(`a-${Date.now()}`)), keccak256(toHex(`b-${Date.now()}`))];
    const proof = await n.seal({ recordHash, lotId: "CO-TEST-1", action: "hold", documentHashes: docs });
    expect(proof.txHash).toMatch(/^0x[0-9a-f]{64}$/);

    const rec = await n.findRecord(recordHash);
    expect(rec?.lotId).toBe("CO-TEST-1");
    expect(rec?.action).toBe("hold");
    expect(rec?.txHash).toBe(proof.txHash);

    const byDoc = await n.findDocument(docs[1]);
    expect(byDoc?.recordHash).toBe(recordHash);
    expect(await n.findDocument(keccak256(toHex("never-sealed")))).toBeUndefined();

    await expect(n.seal({ recordHash, lotId: "CO-TEST-1", action: "release", documentHashes: docs })).rejects.toThrow();
  });
});
