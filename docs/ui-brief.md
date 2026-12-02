# Black Ledger: UI brief

Audience: Enkhmaa (frontend). Owner of the API side: Dolgoon.
Goal: one end-to-end coal lot workflow, shown live at the finals in about 3 minutes of a 10-minute pitch.

## 1. What the demo must show

A coal lot sold on the exchange moves through 6 steps. Each party signs only its own record. The contract compares the weights and the quality. If everything matches, payment is released and the royalty (АМНАТ) is calculated. If not, payment stops.

| # | Step (UI label) | Who signs | What they enter |
|---|---|---|---|
| 1 | Арилжаа | Бирж | quantity, price per tonne, quality spec |
| 2 | Ачилт | Уурхай | mine weight |
| 3 | Шинжилгээ | Лаборатори | Ad, St,d, Mt, Qnet, G |
| 4 | Хил | Хил | border weight |
| 5 | Хүлээн авалт | Худалдан авагч | buyer weight + handover act |
| 6 | Тулгалт | Smart contract (automatic) | nothing, result only |

Two lots in the demo:

| Lot | Mine | Border | Buyer | Result |
|---|---|---|---|---|
| LOT-001 | 6,400 t | 6,392 t | 6,388 t | Төлбөр шилжсэн + АМНАТ |
| LOT-002 | 6,400 t | 6,208 t | — (never recorded) | Хил 3% зөрсөн. Төлбөр зогссон |

LOT-002 stops at the border, so its buyer weight is never entered. In the UI the buyer column shows «—» with «Лот зогссон тул бүртгэгдээгүй».

**The wow moment:** on LOT-002, the border weight is submitted and the lot turns red right away ("Төлбөр зогссон"). Make that transition obvious, with a short animation and the reason in plain words.

## 2. Screens

All UI text is in Mongolian. Target is a 1920×1080 projector. Mobile is not needed.

### `/`: Lot list (Лотууд)
- One row per lot showing:
  - lot id
  - quantity
  - price per tonne
  - current step (e.g. "4/6 Хил")
  - status chip
- Status chips:
  - `in_progress` → «Явж байна»
  - `paid` → «Төлбөр шилжсэн»
  - `held` → «Төлбөр зогссон»
- Clicking a row opens the lot.

### `/lots/[id]`: Lot detail (main screen, most of the demo happens here)
- **Header:** lot id, seller, buyer, quantity, price, and a large status chip.
- **Timeline of the 6 steps.** Each step shows:
  - status: pending, done or failed
  - who signed (party name + role)
  - time
  - the key value (weight, or the quality summary)
  - the document hash, shortened (`0x3f2a…9c1d`) with a copy button
  - the tx link to the explorer
- **Weight comparison:**
  - The three weights side by side: mine, border, buyer.
  - Each weight is compared with **the one before it**, like the contract does:
    - border vs mine: `weights.borderDiffPct`
    - buyer vs border: `weights.buyerDiffPct`
  - The tolerance (0.5%), shown.
  - Any comparison outside tolerance shown in red. A weight that was never recorded shows «—».
- **Quality vs spec:** a table with rows Ad, St,d, Mt, Qnet, G and columns Value, Limit, Pass/Fail.
- **Result card** (after step 6, or as soon as the lot is held):
  - paid: lot value, АМНАТ 5%, amount sent to seller, plus the tx links
  - held: the reason in one sentence plus the step where it failed
- **Action panel ("Дараагийн алхам"):**
  - It shows the form for the next pending step.
  - If the role selected in the header switcher is not the role for that step, show «Энэ алхмыг {Лаборатори} бүртгэнэ» and no form. This makes the point that each party signs only its own claim.
  - On submit:
    1. The button reads «Гарын үсэг зурж байна…».
    2. Then «Блокчэйнд бүртгэж байна…».
    3. When the call returns, the timeline updates.
  - The POST takes about **12–15 seconds** on Sepolia (one block). Mock mode fakes 1.5 s. Never block the whole page while it runs. Show the two stages in order and an elapsed-seconds counter, so the audience sees it working.
- Small note under the file input: «Баримт өөрөө блокчэйнд орохгүй. Зөвхөн hash нь бүртгэгдэнэ.»

### Header: role switcher (global)
- Options: Бирж, Уурхай, Лаборатори, Хил, Худалдан авагч.
- UI state only, so keep it in a React context or the URL. The server decides the signer from the step.

### `/royalty`: Татварын харагдац
- One table: lot, verified buyer weight, value (USDT), АМНАТ (USDT), status, tx.
- Held lots appear with royalty "—" and the reason.

### `/verify`: Нийтийн шалгах хуудас
- The user drops a file.
- The page shows its hash and whether it matches a signed record: lot, step, who signed, when, and the tx link.
- If there's no match: «Энэ баримт бүртгэлд алга».

## 3. Design
- **Font:** Golos Text (Google Fonts) at weights 400/500/600. No heavy weights.
- **Background:** white with neutral greys. Simple. No gradients, no shadows.
- **Status colours:**
  - ok / paid: blue
  - pending: amber
  - held / failed: red
  - **Do not use green accents.**
- **Numbers:** large and tabular (`font-variant-numeric: tabular-nums`). Weights like `6,392 тн`, money like `766,560.00 USDT`.
- **Hashes and addresses:** monospace, shortened, with copy buttons.

## 4. Data contract (the merge boundary)

This is the only thing both sides depend on. The file will be `web/lib/domain/types.ts`. Changes to it go through both of us.

```ts
export type Role = "exchange" | "mine" | "lab" | "border" | "buyer";
export type StepKey = "trade" | "load" | "assay" | "border" | "receive" | "settle";
export type StepStatus = "pending" | "done" | "failed";
export type LotStatus = "in_progress" | "paid" | "held";

export interface Party {
  role: Role;
  name: string;        // generic demo names, e.g. "Хөрөнгийн бирж", "Итгэмжлэгдсэн лаборатори"
  address: `0x${string}`;
}

export interface QualitySpec {
  ashMax: number;       // Ad, %       e.g. 9
  sulfurMax: number;    // St,d, %     e.g. 0.9
  moistureMax: number;  // Mt, %       e.g. 8
  calorificMin: number; // Qnet,ar, kcal/kg  e.g. 5833
  cokingMin: number;    // G index     e.g. 75
}

export type QualityResult = {
  ash: number; sulfur: number; moisture: number; calorific: number; coking: number;
};

export interface QualityCheck {
  param: "ash" | "sulfur" | "moisture" | "calorific" | "coking";
  label: string;        // "Ad", "St,d", "Mt", "Qnet,ar", "G"
  value: number;
  limit: number;
  kind: "max" | "min";
  pass: boolean;
}

export interface WeightCheck {
  mineT?: number;
  borderT?: number;
  buyerT?: number;
  tolerancePct: number;      // 0.5
  borderDiffPct?: number;    // (border - mine) / mine * 100, e.g. -3.0
  buyerDiffPct?: number;     // (buyer - border) / border * 100
  pass: boolean | null;      // null until there is something to compare
}

export interface Settlement {
  outcome: "paid" | "held";
  reason?: string;           // Mongolian sentence, set when held
  failedStep?: StepKey;
  valueUsdt?: string;        // decimal string, e.g. "766560.00"
  royaltyUsdt?: string;      // 5% of value
  sellerUsdt?: string;       // value - royalty
  txHash?: `0x${string}`;
}

interface StepBase {
  key: StepKey;
  status: StepStatus;
  signer?: Party;            // undefined for "settle" (the contract does it)
  signedAt?: string;         // ISO time
  docName?: string;
  docHash?: `0x${string}`;
  txHash?: `0x${string}`;
  explorerUrl?: string;
}

export type StepRecord =
  | (StepBase & { key: "trade"; data?: { quantityT: number; pricePerTonne: number; spec: QualitySpec } })
  | (StepBase & { key: "load"; data?: { weightT: number } })
  | (StepBase & { key: "assay"; data?: { result: QualityResult; checks: QualityCheck[] } })
  | (StepBase & { key: "border"; data?: { weightT: number } })
  | (StepBase & { key: "receive"; data?: { weightT: number } })
  | (StepBase & { key: "settle"; data?: Settlement });

export interface Lot {
  id: string;                // "LOT-001"
  status: LotStatus;
  quantityT: number;
  pricePerTonne: number;     // USDT
  spec: QualitySpec;
  seller: Party;             // the mine
  buyer: Party;
  nextStep: StepKey | null;  // null when finished or held
  nextRole: Role | null;
  steps: StepRecord[];       // always 6, in order
  weights: WeightCheck;
  quality: QualityCheck[];   // empty until the assay is signed
  settlement?: Settlement;
  createdAt: string;
}

export type LotSummary = Pick<Lot, "id" | "status" | "quantityT" | "pricePerTonne" | "nextStep" | "createdAt"> & {
  stepsDone: number;         // 0..6
};

export interface RoyaltyRow {
  lotId: string;
  status: LotStatus;
  buyerWeightT?: number;
  valueUsdt?: string;
  royaltyUsdt?: string;
  reason?: string;
  txHash?: `0x${string}`;
}

export interface VerifyResult {
  hash: `0x${string}`;
  match: null | { lotId: string; step: StepKey; signer: Party; signedAt: string; txHash: `0x${string}` };
}

export interface ApiError { error: { code: "LOT_NOT_FOUND" | "STEP_OUT_OF_ORDER" | "VALIDATION" | "CHAIN_ERROR"; message: string } }
```

**Rules:** the UI never re-computes pass/fail or money. Weight checks, quality checks and settlement all come computed from the API, so the screen and the contract can't disagree.

## 5. API

All routes are under `web/app/api/`. JSON responses. Errors return 4xx/5xx with `ApiError`.

| Method | Path | Body | Returns |
|---|---|---|---|
| GET | `/api/lots` | none | `LotSummary[]` |
| GET | `/api/lots/:id` | none | `Lot` |
| POST | `/api/lots/:id/steps/:step` | `multipart/form-data`: step fields + `document` (file, optional) | `Lot` (updated) |
| GET | `/api/royalty` | none | `RoyaltyRow[]` |
| POST | `/api/verify` | `multipart/form-data`: `document` | `VerifyResult` |
| POST | `/api/demo/reset` | none; header `x-demo-token` on the public deployment | `LotSummary[]` (reseeds both lots). Don't put a reset button in the public UI. |

Step fields for `POST /api/lots/:id/steps/:step`:
- `load`, `border`, `receive`: `weightT`
- `assay`: `ash`, `sulfur`, `moisture`, `calorific`, `coking`
- `settle` is never posted. The server runs it right after `receive` and returns it in the same `Lot`.
- `trade` comes from the reset seed. No form is needed for the demo.

Demo seed after `/api/demo/reset`:
- LOT-001: `trade`, `load`, `assay` and `border` done, next is `receive`.
- LOT-002: `trade`, `load` and `assay` done, next is `border`.

The live part is two submits, about 15 s each on Sepolia:
1. LOT-001 `receive` (role: Худалдан авагч) → paid, royalty shown.
2. LOT-002 `border` (role: Хил) → held, red.

The earlier steps are already signed by their own parties, so the timeline still shows five signers.

## 6. Mock mode (so we can work in parallel)

- `DATA_SOURCE=mock` (the default until the chain is wired) serves the same routes from in-memory data with the same rules, and adds a fake 1.5 s delay on POST so the pending states get exercised.
- `DATA_SOURCE=chain` switches to the contract on testnet. The UI doesn't change.

## 7. Ownership

| Area | Owner |
|---|---|
| `web/app/(ui)/**`, `web/components/**`, styles | Enkhmaa |
| `web/app/api/**`, `web/lib/domain/**`, `web/lib/source/**`, `contracts/**` | Dolgoon |
| `web/lib/domain/types.ts` | both: change only after agreeing |

Merge: separate folders, so the only conflict risk is `types.ts`, `package.json` and `layout.tsx`.
