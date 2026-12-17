#!/usr/bin/env bash
# Commit message lint: Conventional Commits plus the story footer
# (ADR-017).
#
# Two rules, in order:
#   1. the header is Conventional Commits:
#        <type>(<scope>)?: <description>
#      types: feat fix docs style refactor perf test build ci chore revert
#   2. the message carries a footer citing the story it serves:
#        Story: <PREFIX>-NNN
#        Story: <PREFIX>-NNN, <PREFIX>-NNN   (multiple, comma-separated)
#      prefixes: USE HOST BUILD (the roles, plans/README.md).
#      The one exemption is the release bump commit -- chore(release)
#      cites every story it ships, so it carries no single footer.
#
# Replaces the npm commitlint (commitlint.config.js, retired with
# husky in BUILD-7): same teeth -- the header, the Story footer, the
# release exemption, no trailing period, not all upper-case -- one
# implementation, no node dependency, wired via .githooks/commit-msg.
# Called by .githooks/commit-msg. The escape hatch is --no-verify --
# using it is a recorded exemption in RULEBOOK.md, not a convenience.

set -uo pipefail

# the pinned runtime: re-exec under the profile's bash and put its
# tools on PATH (tools/lib.sh; sourced by scripts, never by a shell)
source "$(dirname "${BASH_SOURCE[0]}")/lib.sh"

STORY_PREFIXES="USE,HOST,BUILD"

MSG_FILE="${1:-}"
[ -f "$MSG_FILE" ] || exit 0

# merge commits and reverts carry their own record; squash-composed
# messages keep the footer of the commits they fold
if grep -qE '^# This is a merge|^# reverting' "$MSG_FILE" 2>/dev/null; then
    exit 0
fi

header=$(head -n1 "$MSG_FILE")

# 1. Conventional Commits.
if ! printf '%s' "$header" | grep -qE \
    '^(feat|fix|docs|style|refactor|perf|test|build|ci|chore|revert)(\([^)]+\))?!?: .+'; then
    cat >&2 <<'USAGE_EOF'
commit rejected: header is not Conventional Commits

    <type>(<scope>)?: <description>

types: feat fix docs style refactor perf test build ci chore revert
USAGE_EOF
    exit 1
fi

# 2. Subject teeth carried over from the npm commitlint this
#    replaces: no trailing period, never all upper-case.
subject=${header#*: }
case "$subject" in
*.)
    printf 'commit rejected: subject ends with a period\n' >&2
    exit 1
    ;;
esac
if printf '%s' "$subject" | grep -qE '^[[:upper:][:digit:][:punct:][:space:]]+$' \
    && printf '%s' "$subject" | grep -qE '[[:upper:]]'; then
    printf 'commit rejected: subject is all upper-case\n' >&2
    exit 1
fi

# 3. The story footer -- except the release bump, which ships every
#    story in its changelog instead.
if printf '%s' "$header" | grep -qE '^chore\(release\)!?:'; then
    exit 0
fi
_prefix_re=$(printf '%s' "$STORY_PREFIXES" | tr ',' '|')
if ! grep -qE "^Story: (${_prefix_re})-[0-9]+(, (${_prefix_re})-[0-9]+)*$" "$MSG_FILE"; then
    cat >&2 <<FOOTER_EOF
commit rejected: no story footer

Every commit cites the story it serves:

    Story: <PREFIX>-NNN

Allowed prefixes: ${STORY_PREFIXES}
The stories live in plans/stories/ (see plans/README.md).
The release bump (chore(release)) is the one exemption.
FOOTER_EOF
    exit 1
fi

exit 0
