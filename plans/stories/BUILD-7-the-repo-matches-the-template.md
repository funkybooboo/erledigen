# BUILD-7: The repo matches the template

As a developer, I want this repo's shape to match the house template
(v2.1.1) -- the rulebook, the guards' self-test, the locked runtime,
the planning layer's names, and the workflow docs -- so that every
house repo works the same way and a lesson learned in one lands in
all of them.

**Status**: doing
**Version**: repo infrastructure (outside the release queue -- it
serves the developer role directly, ADR-017; the queue rule covers
product versions)

## Acceptance criteria

- [ ] The rule ledger moves out of AGENTS.md into
      [RULEBOOK.md](../../RULEBOOK.md) with its enforcer
      (`tools/rulebook.sh check`); AGENTS.md becomes a pure router.
      The four existing rows carry over with their proofs.
- [ ] Commit lint is the house form: `tools/commitlint.sh`
      (Conventional Commits + the `Story:` footer, the
      `chore(release)` exemption preserved), wired via `.githooks/`
      on `devenv shell`; husky and the npm commitlint retire.
- [ ] The runtime is locked: `devenv.nix` + `devenv.lock` replace
      `mise.toml`; every task and guard runs from the nix pin
      (bun included -- a deliberate bump off mise's 1.3.14), and
      `tools/lib.sh` re-execs under the profile's bash.
- [ ] CI runs the same commands through the devenv profile
      (install-nix + the devenv binary cache), gains the rulebook
      and selftest jobs, and keeps its existing app gates.
- [ ] `tools/selftest.sh` proves every guard fires on a real
      violation, then passes clean; CI runs it on every push.
- [ ] The planning layer takes the template names: ADRs move to
      `plans/adrs/` (every link updated), the shipped record splits
      into `plans/history/` (one file per version), raw notes become
      `plans/open-questions.md`, and `plans/specs/` opens as the
      reasoning home.
- [ ] `docs/build/` gains the template's dev-home layer:
      `workflows/` (the loop overview + plan/build/ship/fix/operate)
      and `guides/` (the toolbelt map); the docs standards record
      the v2.1.1 doctrine (reader homes, plural directories, the
      reader is a human).
- [ ] No doc, script, or workflow still names mise.

## Notes

The template is the house shape (github.com/funkybooboo/template,
v2.1.1); homelab's OPS-74..78 and dotfiles' DEB-4 are the worked
examples. The adoption filter (the template's ADOPTION.md): port
what the house owns, reconcile what erledigen does better -- lychee
stays ahead of the template's link lint, the dockerized test stacks
and the release self-guarding stay as they are, and the docs role
homes (ADR-020) keep their use/host/build names.

The three operator calls (2026-12-17): ADRs move to plans/adrs/ to
match the template; history.md splits; the bun bump rides the devenv
conversion.
