#!/usr/bin/env bash
# Local playground for sealed launches: a fork of BSC testnet (the deployed Flap Pool Launch Portal and PancakeSwap)
# with Zama's cleartext test stack on top, so every step works without test BNB. On this stack nothing is really
# encrypted: use BSC testnet to check privacy.
#
#   scripts/sealed-local.sh [--seed]     anvil on 127.0.0.1:8546, chain id 31337; stays in the foreground
#
# Writes sealed/deployments/local.json. Env: BSC_TESTNET_RPC_URL.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
export PATH="$PATH:$HOME/.foundry/bin"
UPSTREAM="${BSC_TESTNET_RPC_URL:-https://bsc-testnet-rpc.publicnode.com}"
export BSC_TESTNET_RPC_URL="$UPSTREAM"
LOCAL="http://127.0.0.1:8546"
OUT="$ROOT/sealed/deployments/local.json"

for p in contracts e2e; do [ -d "$ROOT/sealed/$p/node_modules" ] || (cd "$ROOT/sealed/$p" && pnpm install --frozen-lockfile --config.strict-dep-builds=false); done
if cast chain-id --rpc-url "$LOCAL" >/dev/null 2>&1; then echo "something already answers on $LOCAL; stop it first"; exit 1; fi
rm -f "$OUT"
anvil --fork-url "$UPSTREAM" --chain-id 31337 --host 127.0.0.1 --port 8546 --mnemonic-random --accounts 10 --silent &
ANVIL=$!
trap 'kill $ANVIL 2>/dev/null || true' EXIT
for _ in $(seq 1 60); do cast chain-id --rpc-url "$LOCAL" >/dev/null 2>&1 && break; sleep 1; done

cd "$ROOT/sealed/contracts"
ANVIL_RPC_URL="$LOCAL" forge test --match-path 'test/local/LocalStack.t.sol' >/dev/null
mapfile -t ACCTS < <(cast rpc eth_accounts --rpc-url "$LOCAL" | tr -d '[]"' | tr ',' '\n')
LOG=$(TREASURY=${ACCTS[9]} forge script script/Deploy.s.sol --rpc-url "$LOCAL" --unlocked --sender "${ACCTS[0]}" --broadcast 2>&1) || { echo "$LOG"; exit 1; }
FACTORY=$(echo "$LOG" | grep -oE 'SealedLauncherFactory 0x[0-9a-fA-F]{40}' | tail -1 | awk '{print $2}')
mkdir -p "$(dirname "$OUT")"
printf '{ "chainId": 31337, "network": "local", "factory": "%s", "deployBlock": %s }\n' "$FACTORY" "$(cast block-number --rpc-url "$LOCAL")" > "$OUT"
echo "SealedLauncherFactory on the local fork: $FACTORY"
[ "${1:-}" = "--seed" ] && (cd "$ROOT/sealed/e2e" && NETWORK=local pnpm -s seed)
echo "ready"
wait $ANVIL
