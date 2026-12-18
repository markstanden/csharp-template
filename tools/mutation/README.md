# Mutation testing (Stryker.NET)

Audit-only mutation testing for `src/__dotnet_template__.Core/`. It is not part
of the `defined` gate: run it on demand to find covered-but-unasserted logic.

## Run

```bash
./tools/mutation/run.sh
./tools/mutation/run.sh --mutation-level Advanced
```

The runner restores the pinned `dotnet-stryker` tool from `.config/dotnet-tools.json`,
then runs Stryker from `tests/__dotnet_template__.Core.Tests`. Reports land in the
gitignored `.mutation-testing/` directory
(`.mutation-testing/reports/mutation-report.json`).

## Why the MTP runner

`xunit.v3` 4.x runs under Microsoft.Testing.Platform (selected by `global.json`),
and Stryker.NET needs the matching test runner (`"test-runner": "mtp"`). There is no
conditional MSBuild switch: the test project is already an executable MTP test
project with no VSTest packages.

## Scope and thresholds

- `project` is the project under test (`__dotnet_template__.Core.csproj`); only
  its `**/*.cs` files are mutated.
- `thresholds.break` is `0`, so a low score is a report, never a failing build.
- `concurrency` is capped at 4 to stay safe on WSL and small runners.
- Reports stay under `.mutation-testing/`; the directory is in `.gitignore`.

Read survivor clusters rather than only the score: a survivor on a covered line
is a missing assertion, a boundary never crossed, an equivalent mutant with an
argument, or wiring that belongs in an integration test.
