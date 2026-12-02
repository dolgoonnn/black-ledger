// LedgerSource backed by the BlackLedger contract.
// Each party's claim is signed with that party's key (EIP-712); one relayer pays gas and submits.

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  createPublicClient,
  createWalletClient,
  hexToString,
  http,
  keccak256,
  stringToHex,
  toHex,
  type PublicClient,
  type WalletClient,
} from "viem";
import { privateKeyToAccount, type PrivateKeyAccount } from "viem/accounts";
import { blackLedgerAbi } from "../chain/abi";
import { loadChainConfig, type ChainConfig } from "../chain/config";
import { assayTypes, domain, STATUS, STEP_FROM_NUM, STEP_NUM, tradeTypes, weightTypes, ZERO_HASH } from "../chain/typed";
import { deriveLot, royaltyRow, summarize } from "../domain/derive";
import {
  qualityToInt,
  specToInt,
  tonnesToKg,
  usdtToMicro,
  type LotFacts,
  type StepFact,
} from "../domain/facts";
import { partiesFromKeys, ROLES } from "../domain/parties";
import { evaluate } from "../domain/rules";
import { DEMO_LOTS, DEMO_PRICE_PER_T, DEMO_QUALITY, DEMO_QUANTITY_T, DEMO_SPEC } from "../domain/seed";
import { STEP_ROLE, type Hex, type Lot, type Party, type Role, type VerifyResult } from "../domain/types";
import { LedgerError, type DocumentUpload, type LedgerSource, type StepInput } from "./types";
import { assertNextStep, validateInput } from "./validate";

// On-chain lot ids are `${displayId}#${run}`. The current run is read from the chain
// (suffix of the last opened lot), so every machine pointing at the same contract agrees.
// Only original file names are kept locally; they are a display nicety.
interface LocalState {
  docNames: Record<string, string>;
}

// Fixed, generous limits: reset sends dependent txs back to back, so they can't be estimated
// (the lot doesn't exist yet at estimate time). Only used gas is paid. Measured on Sepolia
// (Dec 2026): openLot ≈ 1.4M, i.e. far above a local anvil because of newer storage pricing.
const GAS_OPEN = 3_000_000n;
const GAS_STEP = 2_000_000n;
const RECEIPT_TIMEOUT_MS = 90_000;

type OnchainLot = Awaited<ReturnType<ChainSource["readLot"]>>;

export class ChainSource implements LedgerSource {
  private readonly cfg: ChainConfig;
  private readonly pub: PublicClient;
  private readonly wallet: WalletClient;
  private readonly relayer: PrivateKeyAccount;
  private readonly accounts: Record<Role, PrivateKeyAccount>;
  private readonly parties: Record<Role, Party>;
  private readonly byAddress = new Map<string, Party>();
  private state?: LocalState;

  constructor(cfg: ChainConfig = loadChainConfig()) {
    this.cfg = cfg;
    this.pub = createPublicClient({ transport: http(cfg.rpcUrl), pollingInterval: 1_000 });
    this.relayer = privateKeyToAccount(cfg.relayerKey);
    this.wallet = createWalletClient({ account: this.relayer, transport: http(cfg.rpcUrl) });
    this.parties = partiesFromKeys(cfg.roleKeys);
    this.accounts = Object.fromEntries(ROLES.map((r) => [r, privateKeyToAccount(cfg.roleKeys[r])])) as Record<
      Role,
      PrivateKeyAccount
    >;
    for (const p of Object.values(this.parties)) this.byAddress.set(p.address.toLowerCase(), p);
  }

  // ------------------------------------------------------------------ API

  async listLots() {
    const lots = await Promise.all(DEMO_LOTS.map((d) => this.getLotOrNull(d.id)));
    return lots.filter((l): l is Lot => l !== null).map(summarize);
  }

  async getLot(id: string): Promise<Lot> {
    const lot = await this.getLotOrNull(id);
    if (!lot) throw new LedgerError("LOT_NOT_FOUND", `${id} олдсонгүй.`);
    return lot;
  }

  async submitStep(id: string, input: StepInput, doc?: DocumentUpload): Promise<Lot> {
    validateInput(input);
    const facts = await this.facts(id);
    if (!facts) throw new LedgerError("LOT_NOT_FOUND", `${id} олдсонгүй.`);
    assertNextStep(facts, input);
    const docHash = doc ? keccak256(doc.bytes) : ZERO_HASH;
    const lotId = await this.onchainId(id);
    if (!lotId) throw new LedgerError("LOT_NOT_FOUND", `${id} олдсонгүй.`);
    const hash = await this.sendStep(lotId, input, docHash);
    await this.waitOk(hash);
    if (doc) await this.rememberDoc(docHash, doc.name);
    return this.getLot(id);
  }

  async royalty() {
    const lots = await Promise.all(DEMO_LOTS.map((d) => this.getLotOrNull(d.id)));
    return lots.filter((l): l is Lot => l !== null).map(royaltyRow);
  }

  async verify(bytes: Uint8Array): Promise<VerifyResult> {
    const hash = keccak256(bytes);
    const [ref, rec] = await this.pub.readContract({
      address: this.cfg.ledger,
      abi: blackLedgerAbi,
      functionName: "findDocument",
      args: [hash],
    });
    if (ref.lotId === ZERO_HASH) return { hash, match: null };
    const step = STEP_FROM_NUM[ref.step];
    const txs = await this.stepTxs(ref.lotId);
    return {
      hash,
      match: {
        lotId: displayId(ref.lotId),
        step,
        signer: this.party(rec.signer),
        signedAt: new Date(Number(rec.at) * 1000).toISOString(),
        txHash: txs.get(step),
      },
    };
  }

  /** New run: opens both demo lots and pre-records LOT-002 through the assay. ~4 txs, one block or two. */
  async reset() {
    const state = await this.loadState();
    // lotCount only grows, so it is a run number no earlier reset can have used.
    const run = Number(
      await this.chainCall(() =>
        this.pub.readContract({ address: this.cfg.ledger, abi: blackLedgerAbi, functionName: "lotCount" }),
      ),
    );

    let nonce = await this.pub.getTransactionCount({ address: this.relayer.address, blockTag: "pending" });
    const sent: Hex[] = [];
    for (const d of DEMO_LOTS) {
      const lotId = toLotId(d.id, run);
      const tradeDoc = keccak256(toHex(`${d.id}#${run}:trade-confirmation`));
      sent.push(await this.sendOpen(lotId, tradeDoc, nonce++));
      state.docNames[tradeDoc] = `${d.id}-арилжааны-баталгаа.pdf`;
      if (d.seededThrough === "assay") {
        const loadDoc = keccak256(toHex(`${d.id}#${run}:mine-weighbridge`));
        const assayDoc = keccak256(toHex(`${d.id}#${run}:lab-certificate`));
        sent.push(await this.sendStep(lotId, { step: "load", weightT: d.mineT }, loadDoc, nonce++));
        sent.push(await this.sendStep(lotId, { step: "assay", quality: DEMO_QUALITY }, assayDoc, nonce++));
        state.docNames[loadDoc] = `${d.id}-уурхайн-жин.pdf`;
        state.docNames[assayDoc] = `${d.id}-шинжилгээ.pdf`;
      }
    }
    await this.saveState(state);
    for (const h of sent) await this.waitOk(h);
    return this.listLots();
  }

  // ------------------------------------------------------------------ writes

  private async sendOpen(lotId: Hex, docHash: Hex, nonce?: number): Promise<Hex> {
    const trade = {
      lotId,
      seller: this.parties.mine.address,
      buyer: this.parties.buyer.address,
      quantityKg: BigInt(tonnesToKg(DEMO_QUANTITY_T)),
      priceMicroPerT: usdtToMicro(DEMO_PRICE_PER_T),
      spec: { ...specToInt(DEMO_SPEC) }, // spread: viem can't infer nested structs from a named interface
      docHash,
    };
    const sig = await this.accounts.exchange.signTypedData({
      domain: domain(this.cfg.chainId, this.cfg.ledger),
      types: tradeTypes,
      primaryType: "Trade",
      message: trade,
    });
    return this.chainCall(() =>
      this.wallet.writeContract({
        address: this.cfg.ledger,
        abi: blackLedgerAbi,
        functionName: "openLot",
        args: [trade, sig],
        account: this.relayer,
        chain: null,
        gas: GAS_OPEN,
        nonce,
      }),
    );
  }

  private async sendStep(lotId: Hex, input: StepInput, docHash: Hex, nonce?: number): Promise<Hex> {
    const role = STEP_ROLE[input.step];
    if (!role) throw new LedgerError("VALIDATION", `"${input.step}" алхамд гарын үсэг зурах тал байхгүй.`);
    const signer = this.accounts[role];
    const d = domain(this.cfg.chainId, this.cfg.ledger);

    if (input.step === "assay") {
      const q = qualityToInt(input.quality);
      const sig = await signer.signTypedData({
        domain: d,
        types: assayTypes,
        primaryType: "Assay",
        message: { lotId, ...q, docHash },
      });
      return this.chainCall(() =>
        this.wallet.writeContract({
          address: this.cfg.ledger,
          abi: blackLedgerAbi,
          functionName: "recordAssay",
          args: [lotId, { ...q }, docHash, sig],
          account: this.relayer,
          chain: null,
          gas: GAS_STEP,
          nonce,
        }),
      );
    }

    const kg = BigInt(tonnesToKg(input.weightT));
    const step = STEP_NUM[input.step];
    const sig = await signer.signTypedData({
      domain: d,
      types: weightTypes,
      primaryType: "Weight",
      message: { lotId, step, kg, docHash },
    });
    return this.chainCall(() =>
      this.wallet.writeContract({
        address: this.cfg.ledger,
        abi: blackLedgerAbi,
        functionName: "recordWeight",
        args: [lotId, step, kg, docHash, sig],
        account: this.relayer,
        chain: null,
        gas: GAS_STEP,
        nonce,
      }),
    );
  }

  private async waitOk(hash: Hex) {
    const r = await this.chainCall(() =>
      this.pub.waitForTransactionReceipt({ hash, timeout: RECEIPT_TIMEOUT_MS }),
    );
    if (r.status !== "success") {
      throw new LedgerError("CHAIN_ERROR", `Гүйлгээ амжилтгүй болсон: ${hash}`);
    }
  }

  private async chainCall<T>(fn: () => Promise<T>): Promise<T> {
    try {
      return await fn();
    } catch (err) {
      if (err instanceof LedgerError) throw err;
      const msg = err instanceof Error ? (err as Error & { shortMessage?: string }).shortMessage ?? err.message : String(err);
      throw new LedgerError("CHAIN_ERROR", `Блокчэйн алдаа: ${msg}`);
    }
  }

  // ------------------------------------------------------------------ reads

  private async getLotOrNull(id: string): Promise<Lot | null> {
    const f = await this.facts(id);
    return f ? deriveLot(f, (tx) => `${this.cfg.explorerTxUrl}${tx}`) : null;
  }

  async readLot(lotId: Hex) {
    return this.chainCall(() =>
      this.pub.readContract({ address: this.cfg.ledger, abi: blackLedgerAbi, functionName: "getLot", args: [lotId] }),
    );
  }

  private async facts(id: string): Promise<LotFacts | null> {
    const lotId = await this.onchainId(id);
    if (!lotId) return null;
    const lot: OnchainLot = await this.readLot(lotId);
    if (lot.status === STATUS.None) return null;

    const [records, txs, settleTx, state] = await Promise.all([
      Promise.all(
        ([1, 2, 3, 4, 5] as const).map((s) =>
          this.pub.readContract({
            address: this.cfg.ledger,
            abi: blackLedgerAbi,
            functionName: "getRecord",
            args: [lotId, s],
          }),
        ),
      ),
      this.stepTxs(lotId),
      this.settleTx(lotId),
      this.loadState(),
    ]);

    const fact = (stepNum: 1 | 2 | 3 | 4 | 5): StepFact => {
      const r = records[stepNum - 1];
      const docHash = r.docHash === ZERO_HASH ? undefined : r.docHash;
      return {
        signer: this.party(r.signer),
        signedAt: new Date(Number(r.at) * 1000).toISOString(),
        docHash,
        docName: docHash ? state.docNames[docHash] : undefined,
        txHash: txs.get(STEP_FROM_NUM[stepNum]),
      };
    };

    const last = lot.lastStep;
    const f: LotFacts = {
      id,
      createdAt: new Date(Number(records[0].at) * 1000).toISOString(),
      quantityKg: Number(lot.quantityKg),
      priceMicroPerT: lot.priceMicroPerT,
      spec: { ...lot.spec },
      seller: this.party(lot.seller),
      buyer: this.party(lot.buyer),
      trade: fact(1),
      load: last >= 2 ? { ...fact(2), kg: Number(lot.mineKg) } : undefined,
      assay: last >= 3 ? { ...fact(3), quality: { ...lot.quality } } : undefined,
      border: last >= 4 ? { ...fact(4), kg: Number(lot.borderKg) } : undefined,
      receive: last >= 5 ? { ...fact(5), kg: Number(lot.buyerKg) } : undefined,
      settleTxHash: settleTx,
    };

    const expected = { in_progress: STATUS.InProgress, paid: STATUS.Paid, held: STATUS.Held }[evaluate(f).status];
    if (expected !== lot.status) {
      console.warn(`[black-ledger] rule drift on ${id}: contract status ${lot.status}, TS rules ${expected}`);
    }
    return f;
  }

  private async stepTxs(lotId: Hex): Promise<Map<string, Hex>> {
    const logs = await this.chainCall(() =>
      this.pub.getContractEvents({
        address: this.cfg.ledger,
        abi: blackLedgerAbi,
        eventName: "StepRecorded",
        args: { lotId },
        fromBlock: this.cfg.deployBlock,
      }),
    );
    const m = new Map<string, Hex>();
    for (const l of logs) {
      const step = STEP_FROM_NUM[Number(l.args.step)];
      if (step && l.transactionHash) m.set(step, l.transactionHash);
    }
    return m;
  }

  private async settleTx(lotId: Hex): Promise<Hex | undefined> {
    const [settled, held] = await Promise.all(
      (["Settled", "LotHeld"] as const).map((eventName) =>
        this.chainCall(() =>
          this.pub.getContractEvents({
            address: this.cfg.ledger,
            abi: blackLedgerAbi,
            eventName,
            args: { lotId },
            fromBlock: this.cfg.deployBlock,
          }),
        ),
      ),
    );
    return (settled[0] ?? held[0])?.transactionHash ?? undefined;
  }

  private party(address: Hex): Party {
    return (
      this.byAddress.get(address.toLowerCase()) ?? { role: "exchange", name: "Тодорхойгүй тал", address }
    );
  }

  // ------------------------------------------------------------------ local state

  private async onchainId(id: string): Promise<Hex | null> {
    const run = await this.currentRun();
    return run === null ? null : toLotId(id, run);
  }

  private async currentRun(): Promise<number | null> {
    const read = <T>(fn: () => Promise<T>) => this.chainCall(fn);
    const count = await read(() =>
      this.pub.readContract({ address: this.cfg.ledger, abi: blackLedgerAbi, functionName: "lotCount" }),
    );
    if (count === 0n) return null;
    const last = await read(() =>
      this.pub.readContract({ address: this.cfg.ledger, abi: blackLedgerAbi, functionName: "lotIds", args: [count - 1n] }),
    );
    const m = hexToString(last, { size: 32 }).match(/#(\d+)$/);
    return m ? Number(m[1]) : null;
  }

  private get statePath() {
    return path.join(this.cfg.dataDir, `chain-${this.cfg.chainId}-${this.cfg.ledger.toLowerCase()}.json`);
  }

  private async loadState(): Promise<LocalState> {
    if (this.state) return this.state;
    try {
      this.state = JSON.parse(await readFile(this.statePath, "utf8")) as LocalState;
    } catch {
      this.state = { docNames: {} };
    }
    return this.state;
  }

  private async saveState(s: LocalState) {
    this.state = s;
    await mkdir(this.cfg.dataDir, { recursive: true });
    await writeFile(this.statePath, JSON.stringify(s, null, 2));
  }

  private async rememberDoc(hash: Hex, name: string) {
    const s = await this.loadState();
    s.docNames[hash] = name;
    await this.saveState(s);
  }
}

export function toLotId(displayId: string, run: number): Hex {
  return stringToHex(`${displayId}#${run}`, { size: 32 });
}

export function displayId(lotId: Hex): string {
  return hexToString(lotId, { size: 32 }).replace(/#\d+$/, "");
}
