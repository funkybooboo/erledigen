#!/usr/bin/env bash
# The repo's own lint gate -- the structure checks that run before
# any commit, independent of the JS toolchain (Biome, cspell, lychee,
# tsc stay package-side: they need bun install, run in CI, and are
# named in docs/dev/guides/tooling.md).
#
# Read-only; exit code is 1 if any check FAILED.
#
# Checks: bash -n (parse errors before runtime), ASCII (the standing
# agent-content rule, docs standards), YAML parse (the ": "
# in-plain-scalar trap that compose files are prone to), the grep-c
# trap scan (grep exits 1 on zero matches; counts in error-exit
# contexts carry || true), the dead-words scan (retired tool names
# must not return in living docs; record layers -- plans/ stories,
# history, ADRs, the CHANGELOG -- name retired things verbatim by
# design), and the rulebook check (an enforced rule with no enforcer
# is a bug, and a check that finds nothing fails).
#
# Ported from the template's tools/lint.sh (v2.1.1) and adapted:
# JSON validity stays with Biome (it reads JSONC), and link
# resolution stays with lychee (it resolves URLs too).
#
# Usage:
#   tools/lint.sh

set -uo pipefail

source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

cd "$REPO_ROOT"

FAIL_COUNT=0

fail() {
    printf '    [FAIL]  %s\n' "$*"
    FAIL_COUNT=$((FAIL_COUNT + 1))
}

ok() {
    printf '    [OK]    %s\n' "$*"
}

# 1. Shell syntax: every tool and every hook.
step "shell syntax (bash -n)"
_bad=0
while IFS= read -r f; do
    bash -n "$f" 2>/dev/null || { fail "bash -n: $f"; _bad=1; }
done < <(ls tools/*.sh .githooks/* 2>/dev/null)
[ $_bad -eq 0 ] && ok "all shell files parse"

# 2. ASCII: tracked text files. First-party locale content with a
#    legitimate non-ASCII case gets a path exemption here -- by
#    path, never by blanket exception.
step "ascii (agent-written content)"
_bad=0
while IFS= read -r f; do
    case "$f" in
    # add locale/vendored non-ASCII exemptions here, one case per
    # line, with a reason comment
    *) ;;
    esac
    if LC_ALL=C grep -qP '[^\x00-\x7F]' "$f" 2>/dev/null; then
        fail "non-ascii: $f"
        _bad=1
    fi
done < <(git ls-files | grep -E '\.(sh|md|json|jsonc|toml|yml|yaml|txt|conf|cfg|ini|tla|sql)$')
[ $_bad -eq 0 ] && ok "agent-written content is ascii-clean"

# 3. YAML parse: the compose files and the CI workflows. A ": "
#    inside a plain scalar is the classic silent killer.
step "yaml parse"
if python3 -c 'import yaml' >/dev/null 2>&1; then
    _bad=0
    while IFS= read -r f; do
        python3 -c 'import sys, yaml; yaml.safe_load(open(sys.argv[1]))' \
            "$f" >/dev/null 2>&1 || { fail "yaml: $f"; _bad=1; }
    done < <(git ls-files '*.yaml' '*.yml' | grep -E '^(compose|\.github/)')
    [ $_bad -eq 0 ] && ok "compose and workflow yaml parses"
else
    printf '    [WARN]  pyyaml missing; yaml parse skipped (devenv shell builds the profile)\n'
fi

# 4. The grep-c trap: grep exits 1 on zero matches, so any `grep -c`
#    inside a command substitution or an assignment must carry
#    `|| true` or the enclosing script dies on the empty case.
step "grep-c trap scan"
_bad=0
while IFS= read -r line; do
    f=$(printf '%s' "$line" | cut -d: -f1)
    n=$(printf '%s' "$line" | cut -d: -f2)
    content=$(sed -n "${n}p" "$f")
    case "$content" in
    *'|| true'*|*'|| {*'*) continue ;;
    *)
        fail "grep -c without or-true: $f:$n -- $content"
        _bad=1
        ;;
    esac
done < <(grep -rn 'grep -c' tools/ .githooks/ 2>/dev/null | grep -E '\$\(|=[^=]' | grep -v '|| true')
[ $_bad -eq 0 ] && ok "no unguarded grep -c in error-exit contexts"

# 5. Dead words: retired tool names -- and, since the routines
#    rename (USER-20, ADR-012), the retired vocabulary itself --
#    must not return in living code or docs. Record layers
#    (plans/, CHANGELOG.md, RULEBOOK.md) are exempt -- they name
#    retired things verbatim, by design. Word boundaries keep
#    "mise" out of "Promise" and "recurring" out of "recurrence"
#    (the grammar's own noun) and of camelCase old-shape fixture keys
#    (recurringTasks in version-1 snapshots -- forward-compatibility
#    fixtures keep the retired vocabulary by design, ADR-008)
#    (the grammar's own noun survives, ADR-012); the migrations/
#    directory is history -- old table names live there, and 016
#    names both sides of the rename by necessity. This file is
#    excluded because the pattern itself carries the words.
step "dead words (retired tools and vocabulary in living code)"
_bad=0
while IFS= read -r line; do
    fail "dead word: $line"
    _bad=1
done < <(grep -rniE '\b(mise|storybook|husky|habits?|recurring)\b' \
    docs README.md AGENTS.md tests devenv.nix tools .githooks bruno \
    package.json packages \
    2>/dev/null | grep -v 'tools/lint.sh' | grep -v 'migrations/')
[ $_bad -eq 0 ] && ok "living code and docs name no retired word"

# 6. Naming (DEV-12): module files are kebab-case -- PascalCase
#    survives only for .svelte components -- and the retired
#    Adapter suffix never returns to a file name.
step "file naming (kebab modules, no Adapter suffix)"
_bad=0
while IFS= read -r f; do
    case "$(basename "$f")" in
    *Adapter.ts|*Adapter.test.ts)
        fail "adapter-suffix: $f"
        _bad=1
        ;;
    *.d.ts) ;;
    *)
        if ! printf '%s' "$(basename "$f")" | grep -qE '^[a-z0-9-]+(\.test)?(\.svelte)?\.ts$'; then
            fail "not-kebab: $f"
            _bad=1
        fi
        ;;
    esac
done < <(git ls-files 'packages/*/src/*.ts' 'packages/*/src/**/*.ts' 'packages/*/src/**/**/*.ts' | grep -v 'docs/assets')
[ $_bad -eq 0 ] && ok "module files are kebab, no adapter suffix"

# 6b. Identifier naming (DEV-13): retired identifiers never return
#     in code. Ports are role nouns (clock, not the old provider
#     name); Technology + Role adapters carry no Adapter/Impl
#     suffix. Prose in docs may still say "adapter" -- the pattern's
#     name is legitimate; the retired identifiers are not.
step "identifier naming (clock, no Adapter/Impl identifiers)"
_bad=0
while IFS= read -r line; do
    fail "retired identifier: $line"
    _bad=1
done < <(git grep -nE '\bdateProvider\b|\b[A-Z][A-Za-z0-9]*Adapter\b|\b[A-Z][A-Za-z0-9]*Impl\b' -- 'packages/*/src/*.ts' 'packages/*/src/**/*.ts')
[ $_bad -eq 0 ] && ok "identifiers speak the living names"

# 7. The rulebook: every enforced rule has an enforcer and a live
#    proof, and the table is never empty.
step "rulebook"
if tools/rulebook.sh check; then
    :
else
    fail "rulebook check"
fi

# Verdict.
step "verdict"
if [ "$FAIL_COUNT" -gt 0 ]; then
    printf 'LINT: FAILURES ABOVE (%s)\n' "$FAIL_COUNT"
    exit 1
fi
printf 'LINT: all green\n'
