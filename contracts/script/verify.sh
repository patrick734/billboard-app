#!/usr/bin/env bash
# Verifies the Billboard contracts on the Elysium explorer (Blockscout).
#
#   OWNER=0x… ./script/verify.sh <vault> <billboard>
# The other constructor values default to what the deploy script used.
set -euo pipefail
cd "$(dirname "$0")/.."
VAULT=${1:?Usage: OWNER=0x… ./script/verify.sh <vault> <billboard>}
BILLBOARD=${2:?}
OWNER=${OWNER:?Set OWNER to the owner (the deployer by default)}
TREASURY=${TREASURY:-$OWNER}
V=(--chain 99901 --verifier blockscout --verifier-url https://elysium.kinetiq.xyz/api/ --watch)
forge verify-contract "$VAULT" src/BillboardFeeVault.sol:BillboardFeeVault "${V[@]}" --constructor-args "$(cast abi-encode 'constructor(address,address)' "$OWNER" "$TREASURY")"
forge verify-contract "$BILLBOARD" src/Billboard.sol:Billboard "${V[@]}" --constructor-args "$(cast abi-encode 'constructor(address,address,uint16,uint16,uint256,uint256)' "$OWNER" "$VAULT" "${CREATOR_SHARE_BPS:-5000}" "${RAISE_BPS:-1000}" "${HOLD_FOR:-86400}" "${FLOOR:-100000000000000000}")"
