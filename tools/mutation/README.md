# Mutation testing (Stryker.NET)

Audit-only mutation testing for every production project under `src/`. It is
not part of the `defined` gate: run it on demand to find covered-but-unasserted
logic.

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
