# Mutation testing (Stryker.NET)

Audit-only mutation testing for `src/__dotnet_template__.Core/`. It is not part
of the `defined` gate: run it on demand to find covered-but-unasserted logic.

## Run

```bash
./tools/mutation/run.sh
./tools/mutation/run.sh -- --mutation-level Advanced
```

The runner restores the pinned `dotnet-stryker` tool from `.config/dotnet-tools.json`,
then runs Stryker from `tests/__dotnet_template__.Core.Tests` with
`StrykerMtp=true`. Reports land in the gitignored `.mutation-testing/` directory
(`.mutation-testing/reports/mutation-report.json` and the HTML report).

## Why the MTP switch exists

xunit.v3 3.x under VSTest on .NET 10 silently reports every mutant as survived;
Stryker.NET needs the Microsoft.Testing.Platform test runner (`"test-runner":
"mtp"`). The test project keeps VSTest for `dotnet test` because the current
`defined` gate invokes `dotnet test <workspace>` positionally, which MTP rejects.
Setting the `StrykerMtp` MSBuild property switches the test project to MTP just
for the audit: it emits an executable test project, enables the MTP runner, and
drops the VSTest-only packages. No tracked file is patched or restored.

`xunit.v3` is held on 3.x and `FsCheck.Xunit.v3` on 3.3.4 for the same reason:
FsCheck.Xunit.v3 3.4+ requires xunit.v3 4.x, which is MTP-only.

## Scope and thresholds

- `project` is the project under test (`__dotnet_template__.Core.csproj`); only
  its `**/*.cs` files are mutated.
- `thresholds.break` is `0`, so a low score is a report, never a failing build.
- `concurrency` is capped at 4 to stay safe on WSL and small runners.
- Artefacts, including the incremental cache and sandbox, stay under
  `.mutation-testing/`; the directory is in `.gitignore`.

Read survivor clusters rather than only the score: a survivor on a covered line
is a missing assertion, a boundary never crossed, an equivalent mutant with an
argument, or wiring that belongs in an integration test.
