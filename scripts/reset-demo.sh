#!/usr/bin/env bash
# Resets the public demo: LOT-001 waits at receive, LOT-002 waits at border.
# Reads DEMO_ADMIN_TOKEN from web/.env.local. Takes ~15-30 s (Sepolia).
set -euo pipefail
cd "$(dirname "$0")/../web"
URL="${1:-https://black-ledger-xi.vercel.app}"
TOKEN=$(grep '^DEMO_ADMIN_TOKEN=' .env.local | cut -d= -f2-)
curl -sS -m 180 -X POST -H "x-demo-token: $TOKEN" "$URL/api/demo/reset"
echo
