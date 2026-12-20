# Mutation testing

Audit-only mutation testing for the C# projects (Stryker.NET) and the `.mts`
script tooling (StrykerJS). It is not part of the `defined` gate: run it on
demand to find covered-but-unasserted logic.

## Full audit

The full audit refreshes script coverage, runs both Stryker.NET targets, runs
StrykerJS with its output teed to `.mutation-testing/run.log`, then regenerates
the summary and committed baseline.

### Container run

```bash
podman build -t csharp-template-mutation:local tools/mutation
tools/mutation/run-container.sh              # detached, survives client restarts
tools/mutation/run-container.sh --force      # ignore Stryker incremental state
tools/mutation/run-container.sh --foreground # attached; removes container on exit
podman logs -f csharp-template-mutation
podman stop -t 120 csharp-template-mutation
```

The wrapper defaults to detached podman mode so an interactive client restart
cannot cancel a long audit. It mounts the host checkout at `/work` and host
`/var/tmp/mutation-audit` at the dedicated container path `/mutation-tmp` used
as `TMPDIR`, runs with `HOME=/tmp`, `--init`, `--userns=keep-id`, the invoking
uid/gid, and caps derived from `MUTATION_CONCURRENCY` (`N`, default `4`):

| Setting         | Value     | Why                                                   |
| --------------- | --------- | ----------------------------------------------------- |
| `--cpus`        | `N`       | Matches the Stryker worker count.                     |
| `--memory`      | `${N}g`   | Keeps both language runtimes plus test hosts bounded. |
| `--memory-swap` | `${N}g`   | Disables extra swap for predictable timeouts.         |
| `--pids-limit`  | `N * 128` | Bounds .NET test hosts and parallel mutation workers. |

The same setting is forwarded into the container and reaches both runners:
`run.sh` passes `--concurrency N` to each Stryker.NET target, and
`stryker-js.config.mjs` reads `MUTATION_CONCURRENCY` for StrykerJS. Unset or
empty uses the portable default `4`; an invalid value fails before the audit
starts. Set it per machine or per invocation, for example
`MUTATION_CONCURRENCY=16 tools/mutation/run-container.sh`. A cap below the
configured concurrency slows the audit without improving stability, and a cap
above it leaves headroom unused. The wrapper fails when the image is missing
(printing the build command) or when the named container is already running; a
stale stopped container with the same name is removed before starting.
`MUTATION_IMAGE` and `MUTATION_CONTAINER` override the image tag and container
name.

The image combines Node 26 and the .NET SDK in one container: the Node binary
and npm are copied from `node:26-bookworm-slim` into the .NET SDK 10.0 image,
then `git` and `procps` are installed. The image defaults to the non-root `app`
user (the wrapper overrides with the invoking uid/gid) and prints:

```text
node --version   v26.15.1
dotnet --version 10.0.405
git --version    git version 2.43.0
ps --version     ps from procps-ng 4.0.4
```

Host prerequisites: run `npm ci`, `npm ci --prefix tools/mutation`, and
`dotnet tool restore` before mounting the checkout; the image supplies the
runtimes and tools, while dependencies come from the mounted checkout. The
container restores local .NET tools into `/tmp` for each audit run.

### Host audit

```bash
./tools/mutation/run-audit.sh
./tools/mutation/run-audit.sh --force
```

The audit entry point runs the steps in order and exits non-zero when any step
fails:

1. `npm --prefix tools/mutation run mutation:coverage` — runs the coverage
   command declared in `.defined.json` (`coverage.node.command`) and copies
   `coverage/lcov.info` to `.mutation-testing/lcov.info`.
2. `./tools/mutation/run.sh` — Stryker.NET for the Core and Adapters targets.
3. `npm --prefix tools/mutation run mutation:scripts` — StrykerJS, with stdout
   and stderr teed to `.mutation-testing/run.log` under `bash -o pipefail`.
4. `npm --prefix tools/mutation run mutation:summary` — writes
   `.mutation-testing/summary/module-summary.md` and `survivors.csv`.
5. `npm --prefix tools/mutation run mutation:baseline` — regenerates
   `tools/mutation/BASELINE.md`.

`.mutation-testing/` is gitignored; only `tools/mutation/BASELINE.md` is
published. Keep `.mutation-testing/` host-writable when running in the
container.

## .NET audit (Stryker.NET)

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

### Why the MTP runner

`xunit.v3` 4.x runs under Microsoft.Testing.Platform (selected by `global.json`),
and Stryker.NET needs the matching test runner (`"test-runner": "mtp"`). There is no
conditional MSBuild switch: the test projects are already executable MTP test
projects with no VSTest packages.

### Scope and thresholds

- `project` is the project under test; only its `**/*.cs` files are mutated.
- `thresholds.break` is `0`, so a low score is a report, never a failing build.
- `MUTATION_CONCURRENCY` overrides the portable default `4` for both Stryker.NET
  and StrykerJS; the JSON configs keep `concurrency: 4` as the direct-run
  fallback, and `run.sh` passes the resolved value explicitly.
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
npm --prefix tools/mutation run mutation:coverage      # refresh lcov for the summary
npm --prefix tools/mutation run mutation:summary       # write summary markdown + ledger
npm --prefix tools/mutation run mutation:baseline      # regenerate BASELINE.md
```

`stryker-js.config.mjs` mutates `scripts/core/**/*.mts` and
`scripts/adapters/**/*.mts`, excluding tests and the `property-seed.mts`
channel composition. Reports land under the gitignored
`.mutation-testing/scripts-report.json`; the sandbox is
`.mutation-testing/scripts-sandbox/`.

### Repo-specific exclusions

The script audit excludes tests and `scripts/adapters/property-seed.mts` (the
seed-channel composition helper; its effectful channel setup is covered by the
normal suite). No container-specific exclusions are added: the script suite is
in-process, with adapter process/temp tests running safely inside the audit
container. Add a template-specific exclusion only with a measured reason and
record the cost beside it. The .NET configs mutate every `**/*.cs` in their
production project; no source files are excluded.

## Baseline and summary

The richer committed baseline (`tools/mutation/BASELINE.md`) keeps the .NET
Core/Adapters status table and adds the script audit fields:

- source-file and test-file scope/counts;
- killed, survived, timeout, no-coverage and error counts (`RuntimeError` and
  `CompileError`; `Ignored` is not an error);
- total, covered and strict-kill scores (timeouts excluded from strict);
- dry-run net time parsed from `.mutation-testing/run.log`;
- timeout-mutant `coveredBy` median/p90/max fan-out;
- `NotCovering` test files;
- a grouped per-module table with survivor lines and covered-survivor lines.

Covered-survivor columns require a fresh lcov copy: `mutation:coverage` runs the
declared `coverage.node.command` and copies `coverage/lcov.info` to
`.mutation-testing/lcov.info`. `mutation:summary` writes the same per-file
table to `.mutation-testing/summary/module-summary.md` and the survivor ledger
to `survivors.csv`. `mutation:baseline` reads the Core, Adapters and script
reports plus lcov and the optional run log.

The command wiring and rendering are pure in `scripts/core/mutation-report.mts`
and `scripts/core/mutation-commands.mts`; the thin bindings are
`scripts/lib/mutation-report.mts`, `scripts/lib/mutation-summary.mts` and
`scripts/lib/mutation-coverage.mts`. Container and audit orchestration follow
the same split through `scripts/core/mutation-container.mts`,
`scripts/core/mutation-audit.mts` and their `scripts/lib/` bindings.

There are two `package.json` files in the repository (the root tooling package
and the private mutation package); `.defined.json` declares both so the gate's
`node` step knows which package each target belongs to.

## Gotchas

- Run the npm scripts from the repository root; the scripts `cd ../..` because
  Stryker resolves relative globs from the process working directory.
- The .NET tool manifest lives in `.config/dotnet-tools.json`; the audit
  restores it before each Stryker.NET run. In the container `HOME=/tmp`, so the
  restore and NuGet cache are inside the container's mounted temp space.
- `--force` is forwarded to StrykerJS (the .NET runner has no incremental
  cache and does not accept the flag); the configs already disable incremental
  state, so it remains available for ad-hoc runs.
- Keep `timeoutMS`, `timeoutFactor`, test selection and the lcov input stable
  when comparing two baselines; Stryker counts timeouts as killed, so compare
  strict kills and dry-run net time as well as the headline percentage.
- `/var/tmp/mutation-audit` is mounted at the dedicated `/mutation-tmp` path
  because `/tmp` can be a small tmpfs and the container temp path should not
  live in a public temp namespace; the wrapper creates the host directory and
  `run-audit.sh` creates `TMPDIR`.
- Error counts include only `RuntimeError` and `CompileError`; `Ignored`
  mutants are not errors.
- A `podman stop -t 120` gives Stryker time to flush reports and incremental
  state; removing a running container can leave `.mutation-testing/` partial.

## Capacity

Check inodes, not just space, before a long run:

```bash
df -h . && df -i .
```

Point `TMPDIR` at a disk-backed path when `/tmp` is a small tmpfs:

```bash
TMPDIR=/var/tmp/mutation-audit npm --prefix tools/mutation run mutation:scripts
```

## Survivor triage

The 2026-12-19 triage closed every assertion and boundary gap with tests in
`scripts/core/*.test.mts` and `scripts/adapters/*.test.mts`, including the
`env.mts` import-crash mutant: adapter tests now run first in the tap test set so
the direct adapter test kills it before downstream property tests fail at module
load.

The 2026-12-19 triage left 20 equivalent-mutant survivors in the then-covered
modules; each carries an argument. Later audits cover new modules and report
additional survivors as audit follow-up rather than equivalent mutants:

| Module / survivor                                                         | Why it is equivalent                                                                                                                                              |
| ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `scripts/adapters/fs.mts` `writeFileSync(..., "utf8")`                    | Node's `writeFileSync` defaults to UTF-8 for string data, so omitting the encoding writes identical bytes.                                                        |
| `scripts/core/clean.mts` pruning `other !== path`                         | A path can never start with itself plus `/`, so dropping the self guard changes no predicate result.                                                              |
| `scripts/core/clean.mts` `{ kind: "run", dryRun: false }` / kind literals | The private parser's result is only checked for `help`, `error` and truthy `dryRun`; any other kind and a falsy `dryRun` take the same branch.                    |
| `scripts/core/dev-setup.mts` `replaceAll("\r", "")`                       | The value is compared after `.trim()`, which already removes the CR from CRLF lines before marker matching.                                                       |
| `scripts/core/dev-setup.mts` extra `dirs` seed entry                      | `renamePath` returns before touching the filesystem when a path has no placeholder, so an extra no-placeholder entry has no effect.                               |
| `scripts/core/dev-setup.mts` `separator === -1` ternary false             | `slice(separator + 1)` with `separator === -1` is `slice(0)`, the original `relativePath`.                                                                        |
| `scripts/core/dev-setup.mts` `pathDepth` `/` split                        | `pathDepth` measures both comparator sides consistently; any consistent length metric puts every child after its parent, and unrelated directory renames commute. |
| `scripts/core/dev-setup.mts` stale-dir `other !== path`                   | Same self-prefix invariant as the clean pruning guard.                                                                                                            |
| `scripts/core/dotnet-format.mts` default `args` and `"0"` fallback        | Only `--help`/`-h` are inspected, and both `"0"` and `""` fail the `=== "1"` apply check while unset/empty env selects the fallback.                              |
| `scripts/core/env-file.mts` blank-line guard                              | A blank or arbitrary no-equals line already fails `indexOf("=") <= 0` and returns `null`.                                                                         |
| `scripts/core/mutation-report.mts` `>` in column width                    | Reassigning the same width on equality is identical.                                                                                                              |
| `scripts/core/mutation-report.mts` `"left"` alignment literals            | Alignment only tests for `"right"`; every other string pads right.                                                                                                |
| `scripts/core/paths.mts` loop guards `end > 0` / `end >= 0`               | `charAt(-1)` is `""`, not `"/"`, so the loop still stops at `end === 0`.                                                                                          |
| `scripts/core/verify.mts` default `args`                                  | Only `--help`/`-h` are inspected, and the replacement literal matches neither.                                                                                    |
