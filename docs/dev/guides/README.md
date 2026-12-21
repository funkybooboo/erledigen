# Developer Guides

For the developer about to work inside a specific part of this
codebase. When you would read this: you are about to change a part
whose moving parts are not obvious from the code alone -- the
guards, a playbook, a role.

A guide explains one part: the moving pieces, the invariants that
must hold, the traps that have bitten before, and where the proof
for it lives. One guide per part, named for the part
(`short-name.md`, no numbering -- numbers belong to ADRs and
stories).

What a guide is not:

- A restatement of what the code says -- the code is the
  authority; a guide carries what the code cannot (the why, the
  traps).
- A second home for a decision -- a settled decision is an ADR
  ([../../../plans/adrs/](../../../plans/adrs/README.md)); a guide
  links it.
- A substitute for the standards
  ([../standards/](../standards/)) -- those hold for every guide
  written here.

A trap that can be mechanized is not re-documented here -- it
graduates to the rulebook ([the fix workflow](../workflows/fix.md)).
The traps a guide does carry name their condition, their fix, and
where the fix lives.

Guides update with the code they describe, in the same change
([documentation-standards.md](../standards/documentation-standards.md)).

| Guide | What it explains |
|---|---|
| [tooling.md](./tooling.md) | the guards and the locked runtime: what fires when, how the profile and the pins work, how to add a check |
