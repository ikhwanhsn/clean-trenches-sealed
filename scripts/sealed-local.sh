#!/usr/bin/env bash
# Local playground for sealed launches: a fork of BSC testnet (the deployed Flap Pool Launch Portal and PancakeSwap)
# with Zama's cleartext test stack on top, so every step works without test BNB. On this stack nothing is really
# encrypted: use BSC testnet to check privacy.
#
#   scripts/sealed-local.sh [--seed]     anvil on 127.0.0.1:8546, stays in the foreground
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
# The stack can only be installed as chain 31337, and Flap only works as chain 97. So switch once it is in.
cast rpc anvil_setChainId 97 --rpc-url "$LOCAL" >/dev/null
# The stack calls forge's cheatcode address, which has no code on a plain node: give it code that does nothing.
cast rpc anvil_setCode 0x7109709ECfa91a80626fF3989D68f67F5b1DD12D 0x00 --rpc-url "$LOCAL" >/dev/null
mapfile -t ACCTS < <(cast rpc eth_accounts --rpc-url "$LOCAL" | tr -d '[]"' | tr ',' '\n')
# Point our two implementations at that stack instead of Zama's testnet contracts. Only the three addresses change.
repoint() {
  local code
  code=$(cast code "$1" --rpc-url "$LOCAL" | sed 's/9adac873ae2f737af011f0778305cff0b220ac36/50157cffd6bbfa2dece204a89ec419c23ef5755d/g; s/24f6bbcd97e2fe90e43cb9c32b89a9828d8ece08/e3a9105a3a932253a70f126eb1e3b589c643dd24/g; s/1f7cad0c05fded5f988683adfdb4f242b310cdcb/901f8942346f7ab3a01f6d7613119bca447bb030/g')
  cast rpc anvil_setCode "$1" "$code" --rpc-url "$LOCAL" >/dev/null
}
ASSET=$(forge create src/SealedAsset.sol:SealedAsset --rpc-url "$LOCAL" --unlocked --from "${ACCTS[0]}" --broadcast 2>/dev/null | grep -oE 'Deployed to: 0x[0-9a-fA-F]{40}' | awk '{print $3}')
repoint "$ASSET"
LOG=$(ASSET=$ASSET TREASURY=${ACCTS[9]} forge script script/Deploy.s.sol --rpc-url "$LOCAL" --unlocked --sender "${ACCTS[0]}" --broadcast 2>&1) || { echo "$LOG"; exit 1; }
FACTORY=$(echo "$LOG" | grep -oE 'SealedLauncherFactory 0x[0-9a-fA-F]{40}' | tail -1 | awk '{print $2}')
repoint "$(cast call "$FACTORY" 'launcherImplementation()(address)' --rpc-url "$LOCAL")"
mkdir -p "$(dirname "$OUT")"
printf '{ "chainId": 97, "network": "local", "factory": "%s", "deployBlock": %s }\n' "$FACTORY" "$(cast block-number --rpc-url "$LOCAL")" > "$OUT"
echo "SealedLauncherFactory on the local fork: $FACTORY"
[ "${1:-}" = "--seed" ] && (cd "$ROOT/sealed/e2e" && NETWORK=local pnpm -s seed)
echo "ready"
wait $ANVIL
