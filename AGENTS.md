# AGENTS.md

Guidance for AI agents and humans working in this repository.

## Development environment

- If the project name is still the template placeholder, run
  `./scripts/dev-setup.sh <Name>` to rename it across the repository (file/folder
  names and contents). Do not rename the placeholder by hand.
- Run `./scripts/dev-setup.sh` after cloning and whenever the toolchain changes
  (passing the project name while the placeholder is present). It checks/installs
  dev dependencies, installs git hooks (`core.hooksPath`), and creates `.env` from
  `.env.example`.
- **Keep `scripts/core/dev-setup.mts` up to date.** Whenever a new dev dependency (a
  tool required to build, test, or lint) is introduced, or the app starts reading a
  new environment variable, update `scripts/core/dev-setup.mts` and its entry
  `scripts/lib/dev-setup.mts` (and `.env.example` / `.env` documentation) to
  match. It is the source of truth for the dev environment (`dotnet tool restore`
  and `npm ci`).
- Environment variables that affect the build/test toolchain are documented in
  `.env.example`; the build/test scripts source `.env` when present.
- `opencode.json` configures the Roslyn language server (pinned in
  `.config/dotnet-tools.json`, installed by `dev-setup.sh`). With the experimental
  LSP tool enabled (`OPENCODE_EXPERIMENTAL_LSP_TOOL=true`), prefer the `lsp` tool
  for go-to-definition, find-references, and hover when a symbol is ambiguous or
  spans many files.
- Shell scripts are thin wrappers over the tested `.mts` tooling (run directly by
  Node 26 type stripping): pure decisions live in `scripts/core/` (no Node
  built-ins), one-capability effect adapters in `scripts/adapters/`, and thin entry
  wiring in `scripts/lib/`. Tests live beside core/adapters modules
  (`*.test.mts`, `*.property.test.mts`); do not grow logic back into bash.

## Project layout and wiring

- `src/__dotnet_template__.Core/` is the pure decision library and owns the ports
  (no I/O, no vendor SDKs, no ambient time/random); `src/__dotnet_template__.Adapters/`
  holds the thin effect adapters implementing those ports and references Core
  (never the reverse). Its `README.md` and `AGENTS.md` state the per-project
  minimum.
- Tests: `tests/__dotnet_template__.Core.Tests/` (examples + FsCheck laws),
  `tests/__dotnet_template__.Adapters.Tests/` (observable-effect examples + FsCheck
  law) and `tests/__dotnet_template__.Architecture.Tests/` (NetArchTest dependency
  direction and Core purity rules). All projects are listed in
  `__dotnet_template__.slnx` (`.slnx`, not `.sln`).
- Root `Directory.*` files apply to every project:
    - `Directory.Build.props` — gate-owned (`seed: ["dotnetProps"]`): net10.0,
      `TreatWarningsAsErrors`, `EnforceCodeStyleInBuild`, nullable, implicit usings,
      `AnalysisMode All`, XML docs/CS1591. Don't repeat these in a new csproj; project
      tightening belongs in the unmanaged `Directory.Build.targets`.
    - `Directory.Packages.props` — central package management (CPM) is enabled.
    - `Directory.Build.targets` — `Deterministic`, internals visible to `.Tests`,
      placeholder-only CA1707 suppression (removed by the project rename), the
      banned-API analyser (`BannedSymbols.txt` bans ambient clock and `System.Random`
      in production projects), and the `VerifyFormat` target.
- `.defined.json` owns the gate: pinned image, `seed` tokens (gate-owned
  `.editorconfig`, `.gitattributes`, `Directory.Build.props`, `tsconfig.json`,
  managed AGENTS block and `.github/workflows/defined--verify.yml`), `dotnet`
  test-project parity, `coverage.dotnet` and `coverage.node` floors/source (100%
  floors; the script coverage source is `scripts/core` + `scripts/adapters`), the
  `node` package/check wiring and the `purity` frontier (`pureModules` explicit core
  list, `effects.allow` adapters, `boundaries`). The test projects run under
  Microsoft.Testing.Platform (`global.json`) and generate Cobertura with
  `Microsoft.Testing.Extensions.CodeCoverage`; never duplicate coverage thresholds
  in the csproj or package scripts.
- `tools/mutation/` holds the Stryker.NET configs, `mutation-harness.config.json`
  (image pin, coverage, StrykerJS and .NET targets), `stryker-config.mjs`,
  `scope.json`, `verify-config.mjs` and the private StrykerJS harness
  (`package.json`/lockfile, `stryker-js.config.mjs`); reports go to the
  gitignored `.mutation-testing/`. Mutation is audit-only, never a gate entry;
  the installed `mutation-harness` host launcher owns the container run.

## Guardrails (do not bypass)

- **Code style** is enforced by `.editorconfig` and fails the build
  (`TreatWarningsAsErrors`, `EnforceCodeStyleInBuild`, `AnalysisMode All`). The
  house `.editorconfig` is gate-owned; it relaxes CA1707/CA1515 for `tests/**/*.cs`.
  Public C# members need XML docs (`CS1591`); the test project disables doc
  generation and suppresses CA1062 for generated theory parameters.
- **Formatting** must be clean. `dotnet format` runs in verify mode in the pre-commit
  hook and CI; `defined comply` also runs prettier/shfmt over the git scope. To
  auto-format: `FORMAT_APPLY=1 ./scripts/dotnet-format.sh` (and `defined comply` for
  the gate-owned files).
- **Tests and coverage**: `defined comply` runs the gate and enforces the
  `coverage.dotnet` minimums (100% line and branch over `src/**/*.cs`) and
  `coverage.node` minimums (100% line, branch and function over
  `scripts/core/**/*.mts` and `scripts/adapters/**/*.mts`). `./scripts/verify.sh`
  runs shellcheck, script tests, `tsc --noEmit`, format verification, build and
  tests; it is the fast inner loop. Plain `dotnet build` and the pre-commit hook
  skip tests/coverage.

## Packages, tests and mutation

- Add NuGet dependencies via CPM: put the version in `Directory.Packages.props` and
  reference the package without a version in the csproj. A direct `Version` in a
  csproj fails the build (NU1008). Node dev dependencies are pinned exactly in
  `package.json` with `package-lock.json` (restored by `npm ci`); the StrykerJS
  harness keeps its own private package and lockfile under `tools/mutation/`.
- Tests use xunit v3 4.x, FsCheck (`FsCheck.Xunit.v3` 3.6.0), Shouldly (`ShouldBe`),
  and NSubstitute; Xunit/NSubstitute/Shouldly are global usings in the test csproj.
  Script tests use `node:test` + `node:assert/strict`; TS property tests use
  fast-check through the `PROPERTY_SEED` channel (`scripts/adapters/property-seed.mts`).
- The test projects run under Microsoft.Testing.Platform: `global.json` selects
  `Microsoft.Testing.Platform` as the `dotnet test` runner, `xunit.v3` 4.x is MTP v2
  only, and no VSTest packages are referenced. FsCheck.Xunit.v3 3.6.0 requires
  xunit.v3 4.x.
- Property tests: pair `<Subject>Tests.cs` with `<Subject>PropertyTests.cs` in C#;
  document the law with `/// <summary>`, register an `Arbitrary<T>` with a shrinker
  at the property, keep one law/one Act/one Assert, prove falsifiability with a
  `MutationCase` canary `[Theory]` carrying a control row, and never put a `Replay`
  literal on a property. For `.mts`, pair `<module>.test.mts` with
  `<module>.property.test.mts`: named module-scope generator, one `fc.sample`
  sampling test, every `fc.assert`/`fc.sample` seeded with `{ seed: PROPERTY_SEED }`
  (no numeric literal), `is*`/`has*` clause, `MutationCase` canary with control row.
- Internal members are visible to the test project (`InternalsVisibleTo` in
  `Directory.Build.targets`), so test them directly instead of via reflection.
- Coverage uses `Microsoft.Testing.Extensions.CodeCoverage`; the gate merges the
  Cobertura reports matched by `coverage.dotnet.reports`. Keep `.defined.json` as
  the single coverage-floor authority; add a `.runsettings` via
  `--coverage-settings` only if a third-party module appears in the report.
- Run a single test with `dotnet test --project
tests/__dotnet_template__.Core.Tests/__dotnet_template__.Core.Tests.csproj
--filter-method "*Greet*"` (xunit's MTP filter option); run `npm test` for the
  script suite; run `./scripts/verify.sh` and `defined comply` before committing.
- Mutation audit: `MUTATION_CONCURRENCY=16 mutation-harness audit` (or
  `mutation-harness dry --foreground` for the StrykerJS dry run) runs coverage,
  the two .NET targets (Stryker.NET 5.2.0 pinned in `.config/dotnet-tools.json`,
  one `stryker-*.json` config per `src/*` project, each `"test-runner": "mtp"`),
  StrykerJS (own lockfile), summary and baseline in the pinned container image.
  `npm --prefix tools/mutation run mutation:scripts` remains for StrykerJS-only
  iteration. Do not patch a tracked csproj by hand and do not run mutation while
  editing the tree. Read survivor clusters, not just the percentage.

## Workflow

1. Create a failing test for the new behaviour (property first where a contract
   states a law; canary proves it can fail).
2. Make a change.
3. Add or adjust tests — new logic must be covered (100% line/branch floor).
4. Run `./scripts/verify.sh` for the fast local check.
5. Run `defined comply` after a coherent set of edits — it repairs and verifies the
   full gate; read the JSON errors rather than re-running tools by hand.
6. The pre-commit hook re-checks formatting on commit.
7. CI runs the managed `defined--verify.yml` gate, `dotnet--verify.yml`
   (`verify.sh`) and secretless `sonarqube--scan.yml` analysis on push to `main`
   and on pull requests.
8. Optionally run `mutation-harness audit` (or `npm --prefix tools/mutation run
mutation:scripts` for script-only iteration) after significant logic changes
   and triage survivors; neither is ever required for a green gate.

To rebuild from a clean slate (e.g. to confirm there are no stale artifacts), run
`./scripts/clean.sh` first — it removes `bin/`, `obj/`, `TestResults/`,
`.mutation-testing/`, coverage output, and other temp files recursively (never
inside `.git`). Use `--dry-run` to preview.

## Documentation conventions

- `RULES.md` — human-readable specification of the domain behaviour. Keep it in sync
  when behaviour changes.
- `PLAN.md` — the current plan / roadmap (stub to replace for a new project).
- `README.md` — getting started and project overview; per-project rules live in
  `src/<Project>/{README,AGENTS}.md` and `scripts/{core,adapters}/{README,AGENTS}.md`.
- `tools/mutation/README.md` — mutation audit usage, MTP workaround, StrykerJS
  harness, container caps/overrides and baseline notes.

<!-- defined:start -->

This project is gated by Mark's portable defined gate. Run `defined comply` —
bootstrap, repair and verify in one pass. Run `comply` alone: never chain
`comply && scan` (or `&& verify`) — `comply` already ends with the same no-fix
verification pass, so the second read-only verb repeats every check and
doubles the CPU time for no new signal. (`defined verify` is the pipeline-only
read-only check; `defined scan` runs the static tier only — install-less,
read-only and never adopting — and skips tests, coverage, typecheck, the
.NET family, consumer naming commands and tofu module checks. Its `selection` notice
names every skipped step and tells you to run `comply` for the full verdict.)
A missing ecosystem skips; a missing tool fails loudly.

**Inner loop.** Use `defined scan --files` with `<paths>` as the fast inner
loop over the files you just changed; the `selection` notice names the skipped
steps, so it is never the full verdict.

**When to run it.** After a coherent set of edits, before committing or
handing work back, run `defined comply`. One run after a batch beats one per
file.

**Reading the result.** Every result verb prints one compact JSON line:
`status` and actionable `errors` — read the errors instead of re-running tools
by hand; `--full` adds the per-check `results` map on a first, contextual run.

**After a run.** `git diff`: repairs are real edits to your tree. Fix
findings, then rerun — do not repeat an unchanged failing command. If a check
could not run at all, report the failing step and its error rather than
retrying it as-is. Do not weaken or disable a check just to get green — fix
the finding or raise it upstream.

**What the gate owns.** Nothing is installed unless `.defined.json` `seed`
names it. A named artefact — `.editorconfig`, `.gitattributes`, the ESLint
config, `Directory.Build.props`, `tsconfig.json`, the CI workflow and this
block — is gate-owned:
`comply` keeps it at the gate's copy and `verify` reports a hand-edit as
drift. Everything else in the repo is yours. Keep project tightening in a
layer you own (for .NET, `Directory.Build.targets`) and raise changes to
gate-owned files upstream — never fork them locally.

**A gate-owned file has no consumer tests.** Exclude the seeded ESLint config
and its rule modules from Sonar **coverage** (`sonar.coverage.exclusions`), not
from analysis: a Sonar issue in a gate-owned file is a gate defect, and its
appearance across the estate is the signal that fixes it at the source. Report
it upstream; full `sonar.exclusions` is a temporary, ticket-referenced
exception, removed when the fix ships.

**Public APIs are documented.** Doc comments carry purpose, parameters,
returns, constraints — never name-restating filler; small, well-named private
helpers need no block. The gate proves the sections exist; reviewers prove
the words match (`defined explain jsdoc/require-jsdoc`).

**Knowledge is documented.** Sectioned docs under `docs/`:
`Area`/`Keywords`/`Summary` front-matter, `Date` derived from git, claims
grouped Facts / Inferred / Tested / Open questions. Convention and scrub
checklist: `standards/documentation.md`.

**Design mutation-friendly code and tests.** Design by decision, not line
count: total results, one grammar home, exact assertions and in-process
fakes. `defined explain mutation-friendly` serves the code and test rules.
Oracle checks before the first edit: the limit and limit ± 1; both ends of
`.trim()` (a prefix case is not a suffix case); ≥2-element collections with one
whole-shape `deepEqual`; a positive and negative per named regex alternative;
no untested `?.`/`??` fallback.

**Never weaken a ratchet.** `legacyCodebase` stages a raise to a stricter
standard, never a lowering; new code meets the target from day one. A
branch-local weakening is ignored, not honoured.

**Looking things up.** `defined explain <step-or-rule>` serves house guidance
from the pinned image — offline, no repo writes, matched to the revision that
gates you; prefer it over reading the upstream repository. House standards:
`standards/` (tests, naming, API documentation, shell, YAML) and
`practices/architecture.md`. Tighten the floor; don't fork it.
<!-- defined:end -->
