# Verify

For anyone claiming something works. Human or agent.
When you would read this: before you say "done", and before you
trust a claim someone else made.

This repo's proof floor is its suites, and a claim of done names
which one it rode:

1. **The lint gate** (`devenv tasks run guard:lint`): the
   structure checks -- shell syntax, ASCII, YAML, dead words, the
   rulebook -- pass without a JS toolchain.
2. **The unit suites** (`devenv tasks run test:unit`): the
   parsers, stores, adapters, and shared logic, including the
   contract suites against fixtures.
3. **The e2e + a11y suites** (`devenv tasks run test:e2e`): the
   app driven in a real browser, flows and keyboard paths asserted
   end to end; the axe-core audit passes with zero violations on
   every page and modal.
4. **The guards' self-test** (`devenv tasks run guard:selftest`):
   every check fired on a real violation, then the full gate
   green.
5. **The live drill**: the acceptance criterion's scenario, run
   for real, watched -- for whatever the suites do not already
   cover. A keyboard path works when the key was pressed; a
   restore works when the file came back.

## The rules

- **"Verified" means you ran it and watched it pass.** "Should
  work" means you did not. Say which.
- **Every acceptance criterion maps to at least one suite or
  drill.** A criterion no check can observe is not a criterion;
  rewrite it until it is.
- **Prove the failure mode too, when the guard is the point.** A
  check nobody watched fire on a real defect is a guess -- the
  rulebook's proof column exists for this.
- **Do not advance on a red check.** A red suite, a red lint, a
  failed drill: the next move is the fix, not the next story.
- **The full local mirror is `devenv tasks run ci:all` before a
  PR; CI runs the same.**

## What this complements

[testing.md](./testing.md) owns how to write the suites; this file
owns what "done" means. The principle is the house's: tests are
the first proof that something works, and done is checkable, not
a feeling.
