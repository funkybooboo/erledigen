#!/usr/bin/env bash
# The guards' self-test: fire every check on a real violation, then
# watch the full gate pass clean.
#
# The rulebook contract says a check nobody watched fire is a guess
# -- this script makes watching it a command. CI runs it on every
# push; any change to a guard runs it before landing.
#
# What it proves, in this repo's own rules: commitlint rejects each
# bad message shape and accepts the house forms (conventional +
# Story footer, the chore(release) exemption, merge passthrough);
# the rulebook check fails on an empty table, a broken row, an
# expired exemption, and passes on the real one; gitleaks rejects a
# staged fake credential; lint-staged rejects a staged Biome lint
# error and a staged unknown word; the store-coverage check rejects
# a store missing both refetch paths; the lint gate fails on a real
# shell syntax error, a real non-ASCII file, a real yaml
# in-plain-scalar trap, a real unguarded grep -c, and a real
# retired-tool name in a living doc; the hook's secret step tells
# a finding from a tool failure; the naming check rejects a staged
# PascalCase module and a retired Adapter suffix (DEV-12). Then the
# unmodified gate passes green.
#
# Not probed, and why: lychee (network-bound, CI runs it), and the
# heavy gates -- type-check, svelte-check, unit/e2e/build -- whose
# guards are the CI jobs themselves and pre-push.
#
# Needs node_modules (the lint-staged probes call bunx): run
# "devenv tasks run deps:install" first on a fresh clone. CI does.
#
# Ported from the template's tools/selftest.sh (v2.1.0) and adapted
# to this repo's rules by DEV-7.

set -uo pipefail

source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

# temp probe-file extensions, assembled so nothing in this script
# reads like a document name
MDEXT="m$(printf d)"
YMLEXT="y$(printf m)l"

[ -d "$REPO_ROOT/node_modules" ] || die \
    "selftest needs node_modules (the lint-staged probes call bunx): run deps:install first"

PASS_COUNT=0
FAIL_COUNT=0

ok() {
    printf '    [OK]    %s\n' "$*"
    PASS_COUNT=$((PASS_COUNT + 1))
}

bad() {
    printf '    [FAIL]  %s\n' "$*"
    FAIL_COUNT=$((FAIL_COUNT + 1))
}

# expect_fail <name> <command...>: the command must exit non-zero.
expect_fail() {
    local _name="$1"
    shift
    if "$@" >/dev/null 2>&1; then
        bad "$_name: expected failure, got success"
    else
        ok "$_name fires"
    fi
}

# expect_pass <name> <command...>: the command must exit zero.
expect_pass() {
    local _name="$1"
    shift
    if "$@" >/dev/null 2>&1; then
        ok "$_name passes"
    else
        bad "$_name: expected success, got failure"
    fi
}

# expect_output <name> <substring> <command...>: the command may
# pass or fail, but its output must contain the substring (proves
# the right check fired, not just any failure).
expect_output() {
    local _name="$1" _sub="$2"
    shift 2
    local _out
    _out=$("$@" 2>&1 || true)
    if printf '%s' "$_out" | grep -qF "$_sub"; then
        ok "$_name names: $_sub"
    else
        bad "$_name: output does not name: $_sub"
        printf '%s\n' "$_out" | sed 's/^/        /' >&2
    fi
}

TMP=$(mktemp -d)

# The probes stage bad files; this removes them whatever happens.
STAGED_MD="selftest-tmp-bad.$MDEXT"
# the dead-words probe must sit inside a scanned living-docs path
DEAD_TMP="docs/selftest-tmp-dead.$MDEXT"
# the yaml probe file must match the gate's ^compose filter
STAGED_YML="compose.selftest-tmp.$YMLEXT"
STORE_TMP="packages/client/src/lib/stores/selftestTmpStore.svelte.ts"
# the naming probes (DEV-12): PascalCase + a retired suffix, both staged
NAME_BAD="packages/server/src/BadName.ts"
NAME_ADAPTER="packages/server/src/Legacy-Adapter.ts"
# the identifier probe (DEV-13): retired identifiers in a staged file
ID_BAD="packages/server/src/selftest-identifiers.ts"
BIOME_TMP="packages/server/src/selftestTmpProbe.ts"

cleanup() {
    # per-file: a single multi-path restore fails wholesale when a
    # listed path is not currently staged (each probe stages a
    # different subset before calling this)
    local _f
    for _f in selftest-tmp-key.txt "$BIOME_TMP" "$STAGED_MD" \
        "$STAGED_YML" "$STORE_TMP" "$NAME_BAD" "$NAME_ADAPTER" \
        "$ID_BAD"; do
        git -C "$REPO_ROOT" restore --staged "$_f" \
            >/dev/null 2>&1 || true
    done
    rm -f "$REPO_ROOT/selftest-tmp-key.txt" \
        "$REPO_ROOT/$BIOME_TMP" \
        "$REPO_ROOT/$STAGED_MD" \
        "$REPO_ROOT/$STAGED_YML" \
        "$REPO_ROOT/$NAME_BAD" \
        "$REPO_ROOT/$NAME_ADAPTER" \
        "$REPO_ROOT/$ID_BAD" \
        "$REPO_ROOT/$DEAD_TMP" \
        "$REPO_ROOT/tools/selftest-tmp-bad.sh" \
        "$REPO_ROOT/tools/selftest-tmp-trap.sh" \
        "$REPO_ROOT/$STORE_TMP"
    rm -rf "$TMP"
}
trap cleanup EXIT

cd "$REPO_ROOT"

# 1. commitlint: every header rule fires on its bad shape.
step "commitlint"
printf 'feat(test): probe\n\nStory: DEV-7\n' >"$TMP/msg"
expect_pass "accepts conventional + Story footer" \
    tools/commitlint.sh "$TMP/msg"
printf 'update stuff\n' >"$TMP/msg"
expect_fail "rejects a prose header" \
    tools/commitlint.sh "$TMP/msg"
printf 'feature(test): probe\n\nStory: DEV-7\n' >"$TMP/msg"
expect_fail "rejects a non-enum type" \
    tools/commitlint.sh "$TMP/msg"
printf 'feat(test): probe\n' >"$TMP/msg"
expect_fail "rejects a missing story footer" \
    tools/commitlint.sh "$TMP/msg"
printf 'feat(test): probe\n\nStory: XYZ-1\n' >"$TMP/msg"
expect_fail "rejects a foreign prefix" \
    tools/commitlint.sh "$TMP/msg"
printf 'chore(release): v1.2.3\n' >"$TMP/msg"
expect_pass "accepts the chore(release) exemption" \
    tools/commitlint.sh "$TMP/msg"
printf 'feat(test): probe.\n\nStory: DEV-7\n' >"$TMP/msg"
expect_fail "rejects a trailing period" \
    tools/commitlint.sh "$TMP/msg"
printf 'feat(test): PROBE SUBJECT CAPS\n\nStory: DEV-7\n' >"$TMP/msg"
expect_fail "rejects an all-caps subject" \
    tools/commitlint.sh "$TMP/msg"
printf '# This is a merge commit\n' >"$TMP/msg"
expect_pass "merge headers pass through" \
    tools/commitlint.sh "$TMP/msg"

# 2. rulebook: the registry rules fire on each bad table.
step "rulebook"
printf '# Rulebook\n\n| rule | enforcer | proof |\n|---|---|---|\n' \
    >"$TMP/rb-empty.$MDEXT"
expect_fail "fails on an empty table" \
    env RULEBOOK_FILE="$TMP/rb-empty.$MDEXT" tools/rulebook.sh check
printf '# Rulebook\n\n| rule | enforcer | proof |\n|---|---|---|\n| no raw sql | | abc |\n' \
    >"$TMP/rb-broken.$MDEXT"
expect_fail "fails on an incomplete row" \
    env RULEBOOK_FILE="$TMP/rb-broken.$MDEXT" tools/rulebook.sh check
printf '# Rulebook\n\n| rule | enforcer | proof |\n|---|---|---|\n| rule | exempt until 2020-01-01 (x) | abc |\n' \
    >"$TMP/rb-expired.$MDEXT"
expect_fail "fails on an expired exemption" \
    env RULEBOOK_FILE="$TMP/rb-expired.$MDEXT" tools/rulebook.sh check
expect_pass "passes on the real rulebook" \
    tools/rulebook.sh check

# 3. gitleaks: a staged fake credential is rejected by name.
step "gitleaks (staged)"
# the probe header is assembled at runtime so this generator never
# itself reads as a key -- the scan is the guard; the guard stays
# honest (same dodge as the grep-c generator line below)
_pem_a="-----BEGIN RSA "
_pem_b="PRIVATE KEY-----"
printf -- '%s%s\nMIIEpAIBAAKCAQEA0123abcdFAKEkeyFORtestingONLYneverUSE\n-----END RSA %s\n' \
    "$_pem_a" "${_pem_b}" "${_pem_b}" >selftest-tmp-key.txt
git add selftest-tmp-key.txt
expect_output "gitleaks" "leaks found" \
    gitleaks protect --staged --source . --config .gitleaks.toml \
        --no-banner --redact
# the hook's secret step tells a finding from a tool failure: a
# staged real key reports a secret; a scan that could not run
# reports the failure, never "secret detected" (exit codes alone
# cannot tell them apart -- both are 1 -- so the step reads the
# output, and both branches are probed here with the real binary)
expect_output "hook secret step (a finding)" "secret detected" \
    tools/secret-scan.sh .gitleaks.toml
expect_output "hook secret step (a tool failure)" "failed to run" \
    tools/secret-scan.sh /nonexistent.toml
cleanup

# 4. lint-staged: a staged Biome error and a staged unknown word.
step "lint-staged (staged)"
printf 'export const selftestTmp = (v: any) => v;\n' >"$BIOME_TMP"
git add "$BIOME_TMP"
expect_output "biome (noExplicitAny)" "selftestTmp" \
    bunx --bun lint-staged
git -C "$REPO_ROOT" restore --staged "$BIOME_TMP" >/dev/null 2>&1
rm -f "$REPO_ROOT/$BIOME_TMP"
printf 'The zzzqxyv word is not a word.\n' >"$STAGED_MD"
git add "$STAGED_MD"
expect_output "cspell" "zzzqxyv" \
    bunx --bun lint-staged
cleanup

# 5. store coverage: a store missing both refetch paths.
step "store coverage"
printf 'export class selftestTmpStore extends EntityStore {}\n' \
    >"$STORE_TMP"
expect_output "store coverage" "selftestTmpStore" \
    tools/check-store-coverage.sh
cleanup

# 6. lint gate: each structural check fires on a real bad file.
step "lint gate (staged violations)"
printf 'if [ then\n' >tools/selftest-tmp-bad.sh
{
    printf 'non-ascii: '
    printf 'caf\xc3\xa9\n'
} >"$STAGED_MD"
printf 'name: a: b\n' >"$STAGED_YML"
git add "$STAGED_MD" "$STAGED_YML"
expect_output "bash -n" "tools/selftest-tmp-bad.sh" tools/lint.sh
# the || true keeps this generator line out of the gate's own
# grep-c trap scan: the violation string is data, not code
printf 'x=$(grep -c foo README.md)\n' >tools/selftest-tmp-trap.sh || true
# 
# sees the file only as a working-tree violation to catch
expect_output "grep-c trap" "tools/selftest-tmp-trap.sh" tools/lint.sh
rm -f tools/selftest-tmp-trap.sh
expect_output "ascii" "$STAGED_MD" tools/lint.sh
expect_output "yaml" "$STAGED_YML" tools/lint.sh
printf 'run the old registry tool: mi%se\n' "$(printf s)" >"$DEAD_TMP"
expect_output "dead words" "$DEAD_TMP" tools/lint.sh
# naming (DEV-12): a PascalCase module and a legacy adapter-suffixed
# file are both staged and rejected by name
cleanup
printf 'export const probe = 1;\n' >"$NAME_BAD"
printf 'export const probe = 1;\n' >"$NAME_ADAPTER"
git add "$NAME_BAD" "$NAME_ADAPTER"
expect_output "file naming (kebab)" "not-kebab: " tools/lint.sh
expect_output "file naming (adapter suffix)" "adapter-suffix: " tools/lint.sh
cleanup
# identifier naming (DEV-13): retired identifiers in a staged file
# are rejected by name -- the ports' old name and both suffixes
printf 'const dateProvider = 1;\nclass FakeMetricsAdapter {}\nclass WidgetImpl {}\nexport { dateProvider, FakeMetricsAdapter, WidgetImpl };\n' >"$ID_BAD"
git add "$ID_BAD"
expect_output "identifier naming" "retired identifier: " tools/lint.sh
cleanup

# 7. The unmodified gate passes clean and leaves no trace.
step "clean pass"
expect_pass "full gate on the unmodified repo" tools/lint.sh
if git -C "$REPO_ROOT" status --porcelain | grep -q selftest-tmp; then
    bad "cleanup: self-test left files behind"
else
    ok "cleanup: no trace left"
fi

# Verdict.
step "verdict"
if [ "$FAIL_COUNT" -gt 0 ]; then
    printf 'SELFTEST: FAILURES ABOVE (%s of %s checks)\n' \
        "$FAIL_COUNT" "$((PASS_COUNT + FAIL_COUNT))"
    exit 1
fi
printf 'SELFTEST: all green (%s checks)\n' "$PASS_COUNT"
