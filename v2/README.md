# Black Ledger v2

Contracts are public. Delivery isn't. v2 is the exchange's contract-oversight console: one officer
collects the four documents the MSE coal rule already requires for each lot, the app reconciles
them, the officer decides, and the decision is sealed on a public notary that anyone can check
without an account.

UI polish is Enkhmaa's. This folder owns structure, flows, data and states.

## Run

```bash
cd v2
npm install
npm run dev          # http://localhost:3100 (mock notary, seeded inbox)
npm test             # domain + service tests
```

## Demo script (90 s)

1. `/` inbox: CO-26-1187 is waiting with 0/4 documents.
2. Open it, upload `public/samples/CO-26-1187-{terminal,lab,customs,buyer}.pdf`.
   Customs shows 6,208 t against the terminal's 6,400 t: −3.00 %, tolerance ±0.50 %. Release is locked.
3. Decide *hold* with a reason → sealed. Open *Нийтийн хуудас*.
4. `/verify`: drop `CO-26-1187-customs.pdf` → original, sealed.
   Drop `CO-26-1187-customs-ZASVARLASAN.pdf` (weight edited to 6,308) → not found.
5. Sidebar → *Демо шинэчлэх* resets the inbox.

## Screens

| Route | Who | What |
|---|---|---|
| `/` | Officer | Inbox: KPIs, status tabs, search, aging (days since loading) |
| `/lots/[id]` | Officer | 4 document slots, weight + quality reconciliation, findings, decision, terms, audit trail |
| `/r/[recordHash]` | Public | Sealed decision; recomputes the record hash from the shown facts and checks the chain |
| `/market` | Officer | Live MSE trading reports from comex.mse.mn (last 10 trading days): code, order, tonnes, price, published spec |
| `/verify` (`?h=0x…` prefill) | Public | Drop a document; hashed in the browser, only the hash is sent |

States covered: empty inbox/search, 0–4 documents, unrecognised file → manual entry (flagged),
wrong slot / wrong lot / duplicate file, release blocked on mismatch, sealed (read-only),
not-found lot and record, notary failure (502), loading skeleton, error boundary.

## API

| Method | Path | Notes |
|---|---|---|
| GET | `/api/lots` | Summaries |
| GET | `/api/lots/:id` | Lot + reconciliation |
| PUT / DELETE | `/api/lots/:id/documents/:slot` | Multipart `file`; manual fields `weightT` or `ash,sulfur,moisture,calorific,coking`, `issuer`, `docNo`. 422 `NEEDS_MANUAL` when the file isn't recognised |
| POST | `/api/lots/:id/decision` | `{ action: release\|hold\|retest, reason, note? }` → seals |
| POST | `/api/verify` | Public. `{ hash }` or multipart `file` |
| GET | `/api/records/:hash` | Public record |
| GET | `/api/comex?days=10` | Parsed public MSE trading reports (1–30 days). Upstream pages cached 15 min; partial days listed in `failedDays` |
| POST | `/api/demo/reset` | Presenter reset (`x-demo-token` if `DEMO_ADMIN_TOKEN` set) |

## Domain

- `lib/domain/reconcile.ts`: pure. Terminal weigh-out is the reference; customs and buyer must be
  within the lot's tolerance (bps). Lab quality vs spec; ash inside the contract §5.6 band → price
  discount, beyond it → re-test. Weight mismatch → hold. Royalty base is a reference only.
- `lib/domain/record.ts`: canonical record (lot, terms, decision, document hashes, weights in kg)
  → keccak-256. Same facts → same hash.
- `contracts/src/LotNotary.sol`: `seal(recordHash, lotId, decision, documentHashes)`, operator
  only, once per record. Emits `DocumentSealed(documentHash, recordHash)` so a single document can
  be looked up on chain. No money, no document contents, no personal data on chain.

## Chain mode

Deployed: LotNotary on Sepolia at `0x83bc1bc9b0a6e3eb58d7603c2554aa804a509576` (block 12261033), operator = demo relayer.
A seal takes ~25 s on Sepolia (tx + receipt); the decision button shows a spinner meanwhile.

```bash
cd contracts && forge build && cd ../v2
RPC_URL=… RELAYER_PRIVATE_KEY=0x… node scripts/deploy-notary.mjs >> .env.local
```

Integration test against a local anvil:

```bash
anvil --port 8599 &
RPC_URL=http://127.0.0.1:8599 RELAYER_PRIVATE_KEY=<anvil key 0> node scripts/deploy-notary.mjs
ANVIL_RPC=http://127.0.0.1:8599 NOTARY_ADDRESS=… NOTARY_DEPLOY_BLOCK=… npx vitest run
```

## Sample documents

`node scripts/gen-samples.mjs` renders the demo PDFs with headless Chrome and writes
`lib/fixtures/samples.json` (file hash → fields). That lookup stands in for OCR in the demo so
it can't fail on stage. Re-running changes the hashes; only re-run if the documents change.

## Known limits

- In-memory store: data resets when the server restarts (and per serverless instance on Vercel).
  The chain record survives; `/r/[hash]` and `/verify` still find sealed records on chain.
- No auth: the console assumes one exchange officer.
