#!/usr/bin/env bash
# secret-scan.sh -- the pre-commit staged-changes secret scan.
#
# Usage: tools/secret-scan.sh <gitleaks-config-path>
#
# Exit codes cannot tell a finding from a tool failure (gitleaks
# exits 1 for both) -- the output can. A failure reports the scan
# did not happen, never "secret detected": a missing profile, a
# broken shim, or a bad config must not masquerade as a finding
# (the false-positive class hit on 2026-12-21; both branches are
# probed in tools/selftest.sh).

set -uo pipefail

source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

if [ "$#" -ne 1 ]; then
    die 'usage: secret-scan.sh <gitleaks-config-path>'
fi

_out="$(gitleaks protect --staged --source "$REPO_ROOT" \
    --config "$1" --no-banner --redact 2>&1)"
_status=$?
if [ "$_status" -eq 0 ]; then
    printf '    [OK]    no secrets in staged changes\n'
    exit 0
fi
if printf '%s' "$_out" | grep -q 'leaks found'; then
    printf 'ERROR: secret detected in staged changes\n' >&2
    printf 'Move the secret to an untracked env file (.env.example shows the shape)\n' >&2
    exit 1
fi
printf 'ERROR: gitleaks failed to run (exit %s); the scan did not happen\n' \
    "$_status" >&2
printf '%s\n' "$_out" | sed 's/^/    /' >&2
printf 'The pinned gitleaks lives in the devenv profile; one devenv shell builds it\n' >&2
exit 1
