#!/usr/bin/env bash
# Every server-backed store must sit on both broadcast-refetch paths:
#   1. +layout.svelte wires its initWebSocket() subscription
#   2. refetchAll.ts calls its fetchAll() (the restoring client's own
#      refetch)
#
# A store missing either path is the defect class of #25: a JSON restore
# (ADR-009) left stale data in a store nobody refetched. The check fires
# with the exact fix named in each error; commented-out lines do not
# count as wired.
#
# Usage:
#   tools/check-store-coverage.sh
#
# A store counts as server-backed when it extends EntityStore or defines
# fetchAll. preferencesStore (load(), not fetchAll) stays outside this
# net by design; it is not an EntityStore and was never part of the
# class.
#
# Installed from the correct skill's defect loop; adapted to this repo's
# tools/ conventions.

# No set -e: the loop reports every violation, then exits once.
# No pipefail: grep -q exits early on a match, which SIGPIPEs the
# producer and inverts the result under pipefail.
set -u

source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

LAYOUT="$REPO_ROOT/packages/client/src/routes/+layout.svelte"
REFETCH="$REPO_ROOT/packages/client/src/lib/stores/refetchAll.ts"
STORES_DIR="$REPO_ROOT/packages/client/src/lib/stores"

# Live code only: drop lines whose first non-space character starts a
# comment, so a commented-out wiring does not satisfy the check.
live() { grep -E '^[[:space:]]*[^/[:space:]]' "$1"; }

fail=0
found=0

for f in "$STORES_DIR"/*Store.svelte.ts; do
    base="$(basename "$f" .svelte.ts)"
    [ "$base" = "entityStore" ] && continue

    holds_server_data=0
    grep -q 'extends EntityStore' "$f" && holds_server_data=1
    grep -q 'fetchAll' "$f" && holds_server_data=1
    [ "$holds_server_data" -eq 1 ] || continue
    found=$((found + 1))

    if ! live "$REFETCH" | grep -q "${base}.fetchAll"; then
        printf '    MISSING refetch: %s -- add %s.fetchAll() to refetchAllStores() in packages/client/src/lib/stores/refetchAll.ts\n' \
            "$base" "$base"
        fail=1
    fi
    if ! live "$LAYOUT" | grep -q "${base}.initWebSocket"; then
        printf '    MISSING ws subscription: %s -- wire %s.initWebSocket() in packages/client/src/routes/+layout.svelte\n' \
            "$base" "$base"
        fail=1
    fi
done

if [ "$fail" -eq 1 ]; then
    die "store coverage check FAILED"
fi

step "store coverage OK ($found server-backed stores, all on both refetch paths)"
