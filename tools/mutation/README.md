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
