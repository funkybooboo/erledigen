{
  pkgs,
  lib,
  config,
  inputs,
  ...
}:

# Erledigen's toolchain, hash-locked (BUILD-7): bun, gitleaks, and
# lychee come from the pinned nixpkgs (devenv.lock), and the bash +
# text utilities that run the tools/ scripts and the hooks join them
# -- everything the tasks and guards invoke comes from the lock,
# never the machine (v2 doctrine). The JS dependencies stay a stack
# concern: `bun install` resolves them from the lockfile (bun.lock),
# and the app itself runs in containers (compose.yaml).
#
# This file is the task REGISTRY (the old mise.toml's role); the
# tools/ scripts hold the LOGIC. Anything longer than a plain
# one-liner (test-stack orchestration, build + bundle budget,
# releases, cleaning, the local CI mirror) lives in tools/*.sh and
# the tasks below just delegate to it. Arg-taking operations
# (nuke-db, build-images, update-version, release, changelog) have
# no task: run their script directly -- they find the repo root
# themselves.
#
# Task names are namespace:name (devenv requires it): app: runs the
# stacks, deps: installs, quality: the package-side checks, guard:
# the repo's own gates, test: the suites, build: the artifacts,
# maintain: the upkeep, ci: the local mirror.
{
  # https://devenv.sh/packages/
  packages = [
    pkgs.bashInteractive
    pkgs.coreutils
    pkgs.gnugrep
    pkgs.gnused
    pkgs.gawk
    pkgs.git
    # bun: a deliberate bump off mise's 1.3.14 pin (BUILD-7); the
    # rolling nixpkgs input carries the current line. The lockfile
    # regenerates once under the profile's bun.
    pkgs.bun
    pkgs.gitleaks
    pkgs.lychee
    # the lint gate's yaml parse (compose files, CI workflows)
    (pkgs.python3.withPackages (ps: [ ps.pyyaml ]))
  ];

  # https://devenv.sh/environment-variables/
  # Server + client defaults for local (non-docker) runs; the
  # containers get their configuration from compose environment
  # entries instead.
  env = {
    PORT = "4000";
    CORS_ORIGIN = "*";
    NODE_ENV = "development";
    RATE_LIMIT_RPM = "600";
    VITE_API_URL = "http://localhost:4000";
    VITE_PORT = "3000";
  };

  # https://devenv.sh/tasks/
  tasks = {
    # -- app: the dev / prod stacks (dockerized) ------------------------
    "app:dev" = {
      description = "Start the docker dev stack (server + client, attached)";
      exec = "cd \"$DEVENV_ROOT\" && docker compose up";
    };
    "app:prod" = {
      description = "Build and start the docker prod stack (detached)";
      exec = "cd \"$DEVENV_ROOT\" && docker compose -f compose.prod.yaml up -d --build";
    };
    "app:prod-stop" = {
      description = "Stop the docker prod stack (data volume is kept)";
      exec = "cd \"$DEVENV_ROOT\" && docker compose -f compose.prod.yaml down";
    };
    "app:prod-logs" = {
      description = "Follow the docker prod stack logs";
      exec = "cd \"$DEVENV_ROOT\" && docker compose -f compose.prod.yaml logs -f";
    };
    "app:dev-refresh" = {
      description = "Rebuild dev images and recreate dev containers (run after changing dependencies)";
      exec = ''
        cd "$DEVENV_ROOT"
        tools/build-images.sh dev
        docker compose up -d --force-recreate --remove-orphans server client
      '';
    };
    "app:storybook" = {
      description = "Start Storybook (port 6006) -- local, not dockerized";
      exec = "cd \"$DEVENV_ROOT\" && bun run storybook";
    };

    # -- deps: the JS dependency tree ------------------------------------
    "deps:install" = {
      description = "Install all dependencies";
      exec = "cd \"$DEVENV_ROOT\" && bun install";
    };
    "deps:install-ci" = {
      description = "Install all dependencies (frozen lockfile)";
      exec = "cd \"$DEVENV_ROOT\" && bun install --frozen-lockfile";
    };
    "deps:install-playwright" = {
      description = "Install Playwright browsers";
      exec = "cd \"$DEVENV_ROOT\" && bunx playwright install";
    };

    # -- quality: the package-side checks (bun run wrappers) --------------
    "quality:format" = {
      description = "Format all files with Biome (auto-fix)";
      exec = "cd \"$DEVENV_ROOT\" && bun run format";
    };
    "quality:lint" = {
      description = "Lint all files with Biome (auto-fix)";
      exec = "cd \"$DEVENV_ROOT\" && bun run lint";
    };
    "quality:check" = {
      description = "Check lint and format with Biome (no auto-fix, CI mode)";
      exec = "cd \"$DEVENV_ROOT\" && bun run check:ci";
    };
    "quality:spellcheck" = {
      description = "Spell-check the codebase with cspell";
      exec = "cd \"$DEVENV_ROOT\" && bun run spellcheck";
    };
    "quality:links" = {
      description = "Verify all markdown/source links resolve (lychee)";
      exec = "cd \"$DEVENV_ROOT\" && bun run check-links";
    };
    "quality:secrets" = {
      description = "Scan for secrets in the working tree (gitleaks detect)";
      exec = "cd \"$DEVENV_ROOT\" && bun run scan-secrets";
    };
    "quality:types" = {
      description = "Type-check all packages";
      exec = "cd \"$DEVENV_ROOT\" && bun run type-check";
    };
    "quality:svelte" = {
      description = "Svelte diagnostics (a11y, unused CSS, runes misuse) -- fails on warnings";
      exec = "cd \"$DEVENV_ROOT\" && bun run check:svelte";
    };
    "quality:store-coverage" = {
      description = "Every server-backed store is on both refetch paths (WS + refetchAll)";
      exec = "cd \"$DEVENV_ROOT\" && tools/check-store-coverage.sh";
    };

    # -- guard: the repo's own gates (tools/, nix-locked) ------------------
    "guard:lint" = {
      description = "The repo lint gate: shell syntax, ASCII, yaml, the grep-c trap, the rulebook";
      exec = "cd \"$DEVENV_ROOT\" && tools/lint.sh";
    };
    "guard:rulebook-check" = {
      description = "Validate the RULEBOOK.md rule->enforcer table";
      exec = "cd \"$DEVENV_ROOT\" && tools/rulebook.sh check";
    };
    "guard:selftest" = {
      description = "Fire every guard on a staged real violation, then pass clean";
      exec = "cd \"$DEVENV_ROOT\" && tools/selftest.sh";
    };

    # -- test: the suites --------------------------------------------------
    # unit / e2e / all run in the docker test stack (compose.test.yaml,
    # no host volumes); watch + coverage are local quick loops.
    "test:unit" = {
      description = "Run all unit tests in a container";
      exec = "cd \"$DEVENV_ROOT\" && tools/test-stack.sh unit";
    };
    "test:e2e" = {
      description = "Run Playwright e2e + api tests in the docker test stack";
      exec = "cd \"$DEVENV_ROOT\" && tools/test-stack.sh e2e";
    };
    "test:all" = {
      description = "Run unit tests and Playwright e2e + api tests in the docker test stack";
      exec = "cd \"$DEVENV_ROOT\" && tools/test-stack.sh all";
    };
    "test:watch" = {
      description = "Run unit tests in watch mode -- local";
      exec = "cd \"$DEVENV_ROOT\" && bun run test:watch";
    };
    "test:coverage" = {
      description = "Run unit tests with coverage -- local";
      exec = "cd \"$DEVENV_ROOT\" && bun run test:coverage";
    };

    # -- build: the artifacts -----------------------------------------------
    # Two different builds: build:packages compiles the app packages
    # locally; the docker images build via tools/build-images.sh
    # <dev|test|prod|all> (arg-taking, so the script is the door).
    # The compose stacks also build their images on demand.
    "build:packages" = {
      description = "Build the app packages locally (server via bun build, client via vite) + bundle-size budget";
      exec = "cd \"$DEVENV_ROOT\" && tools/build.sh";
    };
    "build:storybook" = {
      description = "Build Storybook";
      exec = "cd \"$DEVENV_ROOT/packages/client\" && bun run build-storybook";
    };

    # -- maintain: the upkeep ------------------------------------------------
    "maintain:clean" = {
      description = "Remove all build artifacts, caches, and node_modules (tools/clean-repo.sh)";
      exec = "cd \"$DEVENV_ROOT\" && tools/clean-repo.sh";
    };
    "maintain:doctor" = {
      description = "Pre-flight environment check: tools, version sync, docker, ports, repo state (tools/doctor.sh)";
      exec = "cd \"$DEVENV_ROOT\" && tools/doctor.sh";
    };
    "maintain:update-deps" = {
      description = "Update dependencies the safe way (tools/update-deps.sh; args optional)";
      exec = "cd \"$DEVENV_ROOT\" && tools/update-deps.sh";
    };
    "maintain:security" = {
      description = "Run security audit";
      exec = "cd \"$DEVENV_ROOT\" && bun audit";
    };

    # -- ci: the local mirror -------------------------------------------------
    "ci:all" = {
      description = "Run all CI checks locally (mirrors GitHub Actions ci.yml; fully dockerized tests)";
      exec = "cd \"$DEVENV_ROOT\" && tools/ci.sh";
    };
  };

  # Entering the shell is the one-time setup: it wires the git hooks
  # (the repo carries its own .githooks, so devenv's hook module
  # stays off) and puts the pinned tools on PATH.
  enterShell = ''
    git config core.hooksPath .githooks
  '';
}
