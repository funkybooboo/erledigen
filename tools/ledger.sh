#!/usr/bin/env bash
# Rule->enforcer ledger: add, list, and check.
#
# The ledger is a markdown table at the bottom of AGENTS.md:
#
#   ## Rule ledger
#
#   | rule | enforcer | proof |
#   |---|---|---|
#   | no raw SQL string concatenation | parameterized-query lint | abc1234 |
#
# check exits 1 on a data row missing any cell, or an exemption whose
# expiry date has passed. A rule with no enforcer and no expiry is a bug
# in the ledger; check is what makes that visible to CI.
#
# Exemptions live in the enforcer cell:
#   exempt until 2027-06-01 (reason: ...; operator-approved)
#
# Usage:
#   tools/ledger.sh add "rule" "enforcer" "proof commit sha"
#   tools/ledger.sh list
#   tools/ledger.sh check
#
# Installed from the correct skill's toolkit; adapted to this repo's
# tools/ conventions.

set -euo pipefail

source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

AGENTS="${LEDGER_FILE:-$REPO_ROOT/AGENTS.md}"
MARKER="## Rule ledger"

usage() {
    die "usage: ledger.sh add \"rule\" \"enforcer\" \"proof sha\" | list | check"
}

ensure_section() {
    if [ ! -f "$AGENTS" ]; then
        printf '# AGENTS\n\n%s\n\n| rule | enforcer | proof |\n|---|---|---|\n' \
            "$MARKER" >"$AGENTS"
    elif ! grep -q "^$MARKER" "$AGENTS"; then
        printf '\n%s\n\n| rule | enforcer | proof |\n|---|---|---|\n' \
            "$MARKER" >>"$AGENTS"
    fi
}

cmd="${1:-check}"
shift || true

case "$cmd" in
    add)
        [ "$#" -eq 3 ] || usage
        ensure_section
        printf '| %s | %s | %s |\n' "$1" "$2" "$3" >>"$AGENTS"
        note "ledger row added to $AGENTS"
        ;;
    list)
        [ -f "$AGENTS" ] || die "no $AGENTS"
        sed -n "/^$MARKER/,\$p" "$AGENTS"
        ;;
    check)
        [ -f "$AGENTS" ] || exit 0
        awk -v today="$(date +%Y-%m-%d)" '
          /^## Rule ledger/ { inledger = 1; next }
          inledger && /^## / { inledger = 0 }
          inledger && /^\|/ {
            row = $0
            gsub(/^ +| +$/, "", row)
            if (row ~ /^\|-/) next            # separator row
            if (row ~ /^\| rule/) next        # header row
            split(row, c, /\|/)
            if (length(c) < 5) { print "BAD ROW (missing cells): " row; bad = 1; next }
            if (c[2] ~ /^ *$/ || c[3] ~ /^ *$/ || c[4] ~ /^ *$/) {
              print "BAD ROW (empty cell): " row; bad = 1; next
            }
            if (match(c[3], /until [0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]/)) {
              expdate = substr(c[3], RSTART + 6, 10)
              if (expdate < today) { print "EXPIRED EXEMPTION: " row; bad = 1 }
            }
          }
          END { exit bad ? 1 : 0 }
        ' "$AGENTS" || die "ledger check failed"
        step "ledger OK"
        ;;
    *)
        usage
        ;;
esac
