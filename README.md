# Black Ledger

Coal lot settlement for the UBBW 2026 Real World Mining hackathon. Each party (exchange, mine,
lab, border, buyer) signs only its own claim. The contract compares weights and quality with the
trade terms: on a match it releases the escrow to the seller and the royalty (АМНАТ, 5 %) to the
treasury; on a mismatch it holds the lot. Documents stay off-chain; only their hashes are recorded.

- UI brief and API contract: [docs/ui-brief.md](docs/ui-brief.md)
- Contract: [contracts/src/BlackLedger.sol](contracts/src/BlackLedger.sol)
- App (Next.js, UI + API routes): [web/](web/)

## Run the app

```sh
cd web
npm install
cp .env.example .env.local   # mock mode, no chain needed
npm run dev                  # http://localhost:3000, API under /api
```

Chain mode: put the `.env.local` from `scripts/deploy.mjs` in `web/` (it sets `DATA_SOURCE=chain`).
Then `curl -X POST localhost:3000/api/demo/reset` before each demo run (≈15 s on Sepolia).

## Public deployment

https://black-ledger-xi.vercel.app (Vercel, personal scope `dolgoonnns-projects`, chain mode on Sepolia).
- `GET /api/health` shows what the deployment is wired to.
- Reset before a demo: `./scripts/reset-demo.sh` (needs `DEMO_ADMIN_TOKEN` from `web/.env.local`).
- Redeploy: `cd web && npx -y vercel@65.16.0 --scope dolgoonnns-projects deploy --prod`.

## Layout

| Path | What | Owner |
|---|---|---|
| `web/app/(ui)/**`, `web/components/**` | Screens | Enkhmaa |
| `web/app/api/**` | HTTP API (see brief §5) | Dolgoon |
| `web/lib/domain/types.ts` | Shared data contract | both, change only after agreeing |
| `web/lib/domain/*` | Rules, derivation, seed | Dolgoon |
| `web/lib/source/mock.ts` / `chain.ts` | Mock and on-chain data sources | Dolgoon |
| `contracts/` | Foundry project | Dolgoon |

## Tests

```sh
cd web && npm test                                       # rules + mock + validation
cd web && CHAIN_TEST_ENV=.env.local npx vitest run lib/source/chain.int.test.ts   # live chain, ~2 min on Sepolia
cd contracts && forge test                               # contract, parity fixtures, fuzz
```

## Deploy (Sepolia)

```sh
cd contracts && forge build && cd .. && node scripts/gen-abi.cjs
cd web && DEPLOYER_PRIVATE_KEY=0x… node scripts/deploy.mjs .env.local
```

The deployer is also the relayer: it pays gas and funds each lot's escrow with test USDT.
Gas on Sepolia (Dec 2026): `openLot` ≈ 1.2–1.4M, each step ≈ 0.5–0.6M.

Current deployment (Sepolia):
- BlackLedger `0x24688b912ce9ec4dba581091b24ff3bdc0b67bd9` (block 12255528)
- TestUSDT `0x9412ee516515a98e244a349e99a557ceb31f8826`

## Demo limits (say them if asked)
- Signing is not proving: a party can sign a false weight. Mitigations are signed weighbridge
  readings, an accredited-lab registry, cross-checks between independent weights, and revocation.
- Held lots keep the escrow; dispute resolution is out of scope for the prototype.
- Document hashes are unsalted keccak256 so the public verify page can recompute them. Production
  would salt and keep the salt with the issuer.
- Production settlement would emit a release instruction to the exchange's settlement bank;
  test USDT stands in for that here.
