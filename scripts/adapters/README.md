# Script adapters

Thin effect adapters for the script tooling. Each file owns one capability and
is declared in `.defined.json` `purity.effects.allow`; every function reaches
that capability directly.

## Contract

- **One capability per file:** `env.mts` (`env`), `fs.mts` (`fs`),
  `main-module.mts` (`fs`), `process.mts` (`process`), `random.mts` (`random`),
  `subprocess.mts` (`subprocess`). `paths.mts` uses only deterministic built-ins
  and has no allow entry.
- **No decisions or pure helpers in an adapter.** Every exported or private
  top-level function must reach its declared capability
  (`defined/adapter-surface`); move pure logic into `../core/`.
- **`property-seed.mts` is composition:** it reads the environment, a random
  draw and stderr through the adapters, computes the seed with the pure
  `../core/property-seed.mts` decision and configures fast-check; it owns no
  direct effect capability.
- **Tests prove the observable effect** (bytes written, file created, instant
  returned), not exported shape. In-process fakes where possible; real temp
  files/processes are legitimate adapter subjects and carry a why-note plus
  prompt cleanup in `try/finally`.

## Layout

- `fs.mts` + `fs.test.mts` — filesystem reads/writes/list/rename/remove/chmod/
  copy/realpath/executable check.
- `env.mts`, `process.mts`, `random.mts`, `subprocess.mts`, `main-module.mts`,
  `paths.mts` with co-located tests.
- `property-seed.mts` — the test seed channel module (`PROPERTY_SEED`).

## Checks

```bash
npm test                       # node:test examples + property laws
npm run typecheck              # tsc --noEmit (strict, seeded tsconfig)
npm run test:coverage          # node coverage, 100% line/branch/function
defined comply                 # full gate: frontier, boundaries, coverage
```
