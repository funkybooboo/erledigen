# Operate

For anyone who keeps an Erledigen instance running in the world.
When you would read this: before standing up an instance, during
an incident, or when the running thing drifted from what the repo
declares.

The principle is the one the whole repo runs on: the repo is the
source of truth. The compose files declare the stacks -- dev,
test, prod -- and an instance is `docker compose -f
compose.prod.yaml up -d --build` from a checkout. Hand edits on a
box do not survive; change the repo, then redeploy the box.

The operator's home is [docs/operator/](../../operator/README.md) -- the
runbooks live there, not here:

- **Install and upgrade**: [host/install.md](../../operator/install.md),
  [host/upgrade.md](../../operator/upgrade.md)
- **State**: what persists, and how it is backed up and restored
  ([host/backup-restore.md](../../operator/backup-restore.md))
- **Watch**: the monitoring hookup and what to alert on
  ([host/monitoring.md](../../operator/monitoring.md))
- **Configure**: every knob the stack reads
  ([host/configuration.md](../../operator/configuration.md))

For the developer: the stacks a change must keep healthy are
`compose.yaml` (dev), `compose.test.yaml` (the self-contained test
stack CI boots on every PR), and `compose.prod.yaml` (the
published images). A change that alters any of them exercises the
build in CI before it lands -- the rulebook row exists because a
release once shipped images nothing had built.

An incident gets the same reflex as a defect: stabilize first,
then [fix.md](./fix.md) -- fix the class, prove the check fires,
record the rulebook row. A postmortem that ends without a new
guard is a eulogy.
