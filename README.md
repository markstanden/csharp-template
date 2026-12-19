# `__dotnet_template__`

Starter template with engineering guardrails wired in from the first commit:
the `defined` gate, strict code style, warnings-as-errors, formatting, git hooks,
100% line/branch coverage, FsCheck + fast-check property tests, audit-only
mutation harnesses (Stryker.NET + StrykerJS), tested `.mts` scripting, and CI.

## Prerequisites

- .NET SDK 10.x — https://dotnet.microsoft.com/download
- Node.js 26+ and npm — https://nodejs.org/ (tested `.mts` tooling, script tests
  and typecheck)
- shellcheck — https://www.shellcheck.net/
- git
- `defined` launcher and Podman/Docker — https://github.com/markstanden/defined
  (for `defined comply`; see `.defined.json` for the pinned image tag)

## Creating a new project from this template

This is a copy-and-replace starter (not a `dotnet new` template). `__dotnet_template__`
is the placeholder project name — file/folder names, namespaces, and script paths all
use it. To start a new project, run setup with your project name: it renames the
placeholder throughout the repository, then installs hooks and the environment.

```bash
./scripts/dev-setup.sh MyApp   # rename placeholder to MyApp, install hooks, create .env, npm ci
./scripts/verify.sh            # shellcheck + script tests + typecheck + format + build + tests
defined comply                 # full defined gate verdict (adds coverage floors)
```

This section is removed automatically by the rename step.

## Development workflow

| Action                                              | Command                                            |
| --------------------------------------------------- | -------------------------------------------------- |
| Full gate (format, scripts, build, tests, coverage) | `defined comply`                                   |
| Fast local verify                                   | `./scripts/verify.sh`                              |
| Auto-format code                                    | `FORMAT_APPLY=1 ./scripts/dotnet-format.sh`        |
| Clean build/test/mutation artifacts                 | `./scripts/clean.sh`                               |
| Run .NET tests                                      | `dotnet test --solution __dotnet_template__.slnx`  |
| Run script tests                                    | `npm test`                                         |
| Typecheck scripts                                   | `npm run typecheck`                                |
| Script coverage report                              | `npm run test:coverage`                            |
| .NET mutation audit (audit-only)                    | `./tools/mutation/run.sh`                          |
| Script mutation audit (audit-only)                  | `npm --prefix tools/mutation run mutation:scripts` |
| Build                                               | `dotnet build`                                     |

`.defined.json` owns the gate configuration: the pinned image, seeded gate-owned
files (`.editorconfig`, `.gitattributes`, `Directory.Build.props`, `tsconfig.json`,
the managed AGENTS block and `.github/workflows/defined--verify.yml`), the purity
frontier, `node` checks and the coverage floors and source population for both
`.NET` and Node. The test projects run under Microsoft.Testing.Platform
(`global.json`) and write Cobertura with `Microsoft.Testing.Extensions.CodeCoverage`;
never duplicate the coverage floors in the csproj or package scripts.

Property tests use FsCheck in the .NET test projects and fast-check in the
`*.property.test.mts` script files, with the package seed channel. Mutation is an
audit, not a gate check: Stryker.NET via `.config/dotnet-tools.json` and
`tools/mutation/run.sh` (one config per `src` project); StrykerJS via the private
`tools/mutation/package.json` (`mutation:scripts:dry`, `mutation:scripts`). See
`tools/mutation/README.md`.

On WSL or a memory-constrained host, run mutation audits with
`TMPDIR=/var/tmp/mutation-audit`; for the script audit, a Docker container with
memory and CPU limits (for example `--memory=2g --cpus=2`) controls the
environment when OOM or drive-space pressure bites.

The pre-commit hook verifies formatting on every commit. CI runs the managed
`defined--verify.yml` gate and `dotnet--verify.yml` (`npm ci` + `verify.sh`) on
push to `main` and on pull requests. `sonarqube--scan.yml` runs secretless
SonarQube Cloud analysis through GitHub OIDC, importing both the .NET and Node
coverage reports; `.sonarlint/connectedMode.json` binds the IDE to the same
project (`markstanden_csharp-template`).

## Layout

- `src/__dotnet_template__.Core/` — pure decisions and ports (no I/O or ambient
  clock/random); rules in its `README.md` and `AGENTS.md`
- `src/__dotnet_template__.Adapters/` — thin effect adapters implementing Core
  ports over injected dependencies; rules in its `README.md` and `AGENTS.md`
- `tests/__dotnet_template__.Core.Tests/` — Core examples and FsCheck laws
- `tests/__dotnet_template__.Adapters.Tests/` — adapter observable-effect tests
  and FsCheck law
- `tests/__dotnet_template__.Architecture.Tests/` — NetArchTest dependency and
  purity rules; the banned-API analyser enforces ambient clock/random bans
- `scripts/core/` — pure `.mts` decisions and orchestrators (no Node built-ins)
- `scripts/adapters/` — one-capability `.mts` effect adapters
- `scripts/lib/` — thin entry wiring behind the `scripts/*.sh` wrappers
- `tools/mutation/` — Stryker.NET configs + `run.sh` and the private StrykerJS
  harness; reports under the gitignored `.mutation-testing/`
- `package.json` / `package-lock.json` — pinned script tooling (fast-check,
  TypeScript, `@types/node`); `tsconfig.json` is gate-owned via the `tsconfig`
  seed token
- `.config/dotnet-tools.json` — pinned local tools (Roslyn LSP, dotnet-stryker)
- `.defined.json` — `defined` gate configuration, purity frontier and coverage
  floors
- `.githooks/` — git hooks (installed by `dev-setup.sh`)
- `.github/workflows/` — `defined--verify.yml` (managed), `dotnet--verify.yml` and `sonarqube--scan.yml`

## LSP (Roslyn) for AI agents

The repository ships opencode configuration (`opencode.json`) that runs the Roslyn
language server for C# instead of the default `csharp-ls`. The server is pinned as a
local .NET tool in `.config/dotnet-tools.json` and installed by `dev-setup.sh`
(`dotnet tool restore`), so every machine gets the same version.

- To bump the pinned Roslyn version, edit `.config/dotnet-tools.json` and re-run
  `./scripts/dev-setup.sh` (or `dotnet tool restore`).
- Diagnostics are delivered to opencode automatically. For agent-side semantic
  navigation (go-to-definition, find-references, hover), enable the experimental LSP
  tool with `OPENCODE_EXPERIMENTAL_LSP_TOOL=true` (see AGENTS.md).

## Env overrides

See `.env.example`. `dev-setup.sh` creates `.env` from it, and the build/test scripts
source it when present. Overrides include `FORMAT_ANALYZER_SEVERITY` and
`FORMAT_APPLY`. Coverage floors live in `.defined.json`; mutation thresholds and
scope live in `tools/mutation/`.
