# AGENTS.md — script core

_Project-local rules; repo-wide rules live in the root `AGENTS.md`._

- Keep this directory pure: no `node:*` imports (not even `node:path` or
  `node:url`), no ambient globals (`process`, `console`, `Date`, `Math.random`,
  timers), no parameter property writes. `defined/pure-module` fails the gate
  on any of these.
- Take effects through an injected environment interface or callback; add the
  port to the core module and implement it in `../adapters/`.
- Add every new core module to `.defined.json` `purity.pureModules` (explicit
  file list; tests are not selected).
- Test-first: read `~/.config/opencode/TESTING.md` before writing a test. Pair
  `<name>.test.mts` examples with `<name>.property.test.mts` laws: one law per
  test, named module-scope generator, one `fc.sample` sampling test, every
  `fc.assert`/`fc.sample` seeded by `PROPERTY_SEED`, shared clause named
  `is*`/`has*`/`composesToIdentity*`, and a `MutationCase` canary with a control
  row. No numeric seed literal.
- Coverage floors are 100% line/branch/function per file over
  `scripts/core/**/*.mts` (`.defined.json`); add deterministic examples for
  uncovered branches, never lower a floor.
- Keep `README.md` here current; the repo README only indexes it.
- Run `./scripts/verify.sh` and `defined comply` before committing; run the
  StrykerJS audit (`npm --prefix tools/mutation run mutation:scripts`) after
  significant logic changes and triage survivors.
