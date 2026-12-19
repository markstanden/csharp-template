# Mutation testing

Audit-only mutation testing for the C# projects (Stryker.NET) and the `.mts`
script tooling (StrykerJS). It is not part of the `defined` gate: run it on
demand to find covered-but-unasserted logic.

## .NET audit (Stryker.NET)

## Run

```bash
./tools/mutation/run.sh
./tools/mutation/run.sh --mutation-level Advanced
```

The runner restores the pinned `dotnet-stryker` tool from
`.config/dotnet-tools.json`, then runs each config in turn:

| Target   | Config                                 | Runs from                                  | Reports                               |
| -------- | -------------------------------------- | ------------------------------------------ | ------------------------------------- |
| Core     | `tools/mutation/stryker-core.json`     | `tests/__dotnet_template__.Core.Tests`     | `.mutation-testing/core/reports/`     |
| Adapters | `tools/mutation/stryker-adapters.json` | `tests/__dotnet_template__.Adapters.Tests` | `.mutation-testing/adapters/reports/` |

Reports are gitignored under `.mutation-testing/`.

## Why the MTP runner

`xunit.v3` 4.x runs under Microsoft.Testing.Platform (selected by `global.json`),
and Stryker.NET needs the matching test runner (`"test-runner": "mtp"`). There is no
conditional MSBuild switch: the test projects are already executable MTP test
projects with no VSTest packages.

## Scope and thresholds

- `project` is the project under test; only its `**/*.cs` files are mutated.
- `thresholds.break` is `0`, so a low score is a report, never a failing build.
- `concurrency` is capped at 4 to stay safe on WSL and small runners.
- Keep one config per production project; a new `src/*` project adds a config,
  a target in `scripts/lib/mutation.mts` and a row above.

Read survivor clusters rather than only the score: a survivor on a covered line
is a missing assertion, a boundary never crossed, an equivalent mutant with an
argument, or wiring that belongs in an integration test.

## Script audit (StrykerJS)

`tools/mutation/package.json` is a private package with its own lockfile and
exact pins (`@stryker-mutator/core`, `@stryker-mutator/tap-runner` and a local
`typescript` pin for Stryker's TS-config preprocessor). Install it once with
`npm ci --prefix tools/mutation`.

```bash
npm --prefix tools/mutation run mutation:scripts:dry   # prove sandbox and test set
npm --prefix tools/mutation run mutation:scripts       # full audit (audit-only)
npm --prefix tools/mutation run mutation:baseline      # regenerate BASELINE.md
```

`stryker-js.config.mjs` mutates `scripts/core/**/*.mts` and
`scripts/adapters/**/*.mts`, excluding tests and the `property-seed.mts`
channel composition. Reports land under the gitignored
`.mutation-testing/scripts-report.json`; the sandbox is
`.mutation-testing/scripts-sandbox/`.

On WSL or a constrained host, run the audit with disk-backed temp storage
(`TMPDIR=/var/tmp/mutation-audit`) and keep the concurrency cap at 4. The work
machine controlled OOM and drive-space pressure by running the TypeScript audit
inside Docker with memory and CPU limits (for example `--memory=2g --cpus=2`):
the project mounts read-write, the audit stays isolated from the host's temp
quota and process count, and the same lockfile runs unchanged.

The current audit baseline is recorded in [`BASELINE.md`](BASELINE.md).

## Survivor triage

The 2026-12-19 triage closed every assertion and boundary gap with tests in
`scripts/core/*.test.mts` and `scripts/adapters/*.test.mts`, including the
`env.mts` import-crash mutant: adapter tests now run first in the tap test set so
the direct adapter test kills it before downstream property tests fail at module
load.

The 21 remaining survivors are equivalent mutants; each carries an argument:

| Module / survivor                                                         | Why it is equivalent                                                                                                                                                           |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `scripts/adapters/fs.mts` `writeFileSync(..., "utf8")`                    | Node's `writeFileSync` defaults to UTF-8 for string data, so omitting the encoding writes identical bytes.                                                                     |
| `scripts/core/clean.mts` pruning `other !== path`                         | A path can never start with itself plus `/`, so dropping the self guard changes no predicate result.                                                                           |
| `scripts/core/clean.mts` `{ kind: "run", dryRun: false }` / kind literals | The private parser's result is only checked for `help`, `error` and truthy `dryRun`; any other kind and a falsy `dryRun` take the same branch.                                 |
| `scripts/core/dev-setup.mts` `replaceAll("\r", "")`                       | The value is compared after `.trim()`, which already removes the CR from CRLF lines before marker matching.                                                                    |
| `scripts/core/dev-setup.mts` extra `dirs` seed entry                      | `renamePath` returns before touching the filesystem when a path has no placeholder, so an extra no-placeholder entry has no effect.                                            |
| `scripts/core/dev-setup.mts` `separator === -1` ternary false             | `slice(separator + 1)` with `separator === -1` is `slice(0)`, the original `relativePath`.                                                                                     |
| `scripts/core/dev-setup.mts` `left.split("/")`                            | The directory sort only orders ancestors before descendants; both segment count and character count put every child after its parent, and unrelated directory renames commute. |
| `scripts/core/dev-setup.mts` stale-dir `other !== path`                   | Same self-prefix invariant as the clean pruning guard.                                                                                                                         |
| `scripts/core/dotnet-format.mts` default `args` and `"0"` fallback        | Only `--help`/`-h` are inspected, and both `"0"` and `""` fail the `=== "1"` apply check while unset/empty env selects the fallback.                                           |
| `scripts/core/env-file.mts` blank-line guard                              | A blank or arbitrary no-equals line already fails `indexOf("=") <= 0` and returns `null`.                                                                                      |
| `scripts/core/mutation-report.mts` `>` in column width                    | Reassigning the same width on equality is identical.                                                                                                                           |
| `scripts/core/mutation-report.mts` `"left"` alignment literals            | Alignment only tests for `"right"`; every other string pads right.                                                                                                             |
| `scripts/core/mutation-report.mts` group-set `.sort()`                    | Module rows are already sorted by full path and each group is a path prefix, so the set is inserted in group order.                                                            |
| `scripts/core/paths.mts` loop guards `end > 0` / `end >= 0`               | `charAt(-1)` is `""`, not `"/"`, so the loop still stops at `end === 0`.                                                                                                       |
| `scripts/core/verify.mts` default `args`                                  | Only `--help`/`-h` are inspected, and the replacement literal matches neither.                                                                                                 |
