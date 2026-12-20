# Script core

Pure script logic: decisions, parsers and orchestration over injected
interfaces. No module here reads the clock, the environment, the filesystem or
the process; those effects live in `../adapters/`.

## Contract

- **No Node built-in imports.** `defined/pure-module` rejects every `node:*`
  import and ambient global; type-only imports and relative imports within
  `scripts/core/` are allowed. Pass values and callbacks in instead.
- **No parameter writes.** Return new values; keep local accumulators local.
- **Listed in `.defined.json` `purity.pureModules`.** Add any new core module
  to that explicit list (the current gate selector otherwise covers colocated
  tests too).
- **Boundary:** core may import only core. Effects are reached through the
  injected environment interfaces (`CleanEnvironment`, `VerifyEnvironment`,
  `DevSetupEnvironment`, `MutationEnvironment`, `DotnetFormatEnvironment`).
- **Tests live beside the module** as `<name>.test.mts`; `<name>.property.test.mts`
  holds fast-check laws with a named generator, sampling test, `PropertySeed`
  channel and a `MutationCase` canary.

## Layout

- `clean.mts`, `verify.mts`, `dotnet-format.mts`, `mutation.mts` — script
  decisions and CLI orchestrators over injected effects.
- `mutation-report.mts` — Stryker report parsing, rich script baseline/summary
  rendering and lcov/dry-run inputs.
- `mutation-commands.mts` — coverage, summary and baseline command wiring.
- `mutation-concurrency.mts` — shared `MUTATION_CONCURRENCY` parser and default
  (`4`) used by Stryker.NET, StrykerJS and the container caps.
- `mutation-container.mts`, `mutation-audit.mts` — podman container wrapper and
  full-audit orchestration decisions.
- `dev-setup.mts` — template rename/bootstrap logic and pure helpers.
- `env-file.mts`, `ordering.mts`, `paths.mts`, `tool-bin.mts`, `tree.mts` — shared pure helpers.
- `command.mts` — command runner port types and exit-status normalisation.
- `property-seed.mts` — the pure seed decision (`PROPERTY_SEED` override → CI
  pin → local draw); the effectful channel is `../adapters/property-seed.mts`.

## Checks

```bash
npm test                       # node:test examples + property laws
npm run typecheck              # tsc --noEmit (strict, seeded tsconfig)
npm run test:coverage          # node coverage, 100% line/branch/function
defined comply                 # full gate, including purity and the frontier
npm --prefix tools/mutation run mutation:scripts:dry
npm --prefix tools/mutation run mutation:scripts
```
