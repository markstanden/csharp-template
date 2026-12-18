# `__dotnet_template__`

Starter template with engineering guardrails wired in from the first commit:
the `defined` gate, strict code style, warnings-as-errors, formatting, git hooks,
100% line/branch coverage, FsCheck property tests, an audit-only Stryker.NET
mutation harness, tested `.mts` scripting, and CI.

## Prerequisites

- .NET SDK 10.x — https://dotnet.microsoft.com/download
- Node.js 26+ — https://nodejs.org/ (tested `.mts` tooling and script tests)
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
./scripts/dev-setup.sh MyApp   # rename placeholder to MyApp, install hooks, create .env
./scripts/verify.sh            # shellcheck + script tests + format + build + tests
defined comply                 # full defined gate verdict (adds coverage floors)
```

This section is removed automatically by the rename step.

## Development workflow

| Action                                              | Command                                     |
| --------------------------------------------------- | ------------------------------------------- |
| Full gate (format, scripts, build, tests, coverage) | `defined comply`                            |
| Fast local verify                                   | `./scripts/verify.sh`                       |
| Auto-format code                                    | `FORMAT_APPLY=1 ./scripts/dotnet-format.sh` |
| Clean build/test/mutation artifacts                 | `./scripts/clean.sh`                        |
| Run tests                                           | `dotnet test`                               |
| Run script tests                                    | `node --test 'scripts/lib/*.test.mts'`      |
| Mutation audit (audit-only)                         | `./tools/mutation/run.sh`                   |
| Build                                               | `dotnet build`                              |

`.defined.json` owns the gate configuration: the pinned image, seeded gate-owned
files (`.editorconfig`, `.gitattributes`, `Directory.Build.props`, the managed AGENTS
block and `.github/workflows/defined--verify.yml`) and the coverage floors and source
population. The test project runs under Microsoft.Testing.Platform (`global.json`)
and writes Cobertura with `Microsoft.Testing.Extensions.CodeCoverage`; never
duplicate the coverage floors in the csproj.

Property tests use FsCheck (`tests/.../GreeterPropertyTests.cs`); mutation tests use
Stryker.NET via `.config/dotnet-tools.json` and `tools/mutation/` (see
`tools/mutation/README.md`). Mutation is an audit, not a gate check.

The pre-commit hook verifies formatting on every commit. CI runs the managed
`defined--verify.yml` gate and `dotnet--verify.yml` (`verify.sh`) on push to `main`
and on pull requests.

## Layout

- `src/__dotnet_template__.Core/` — domain logic (keep I/O out of this project)
- `tests/__dotnet_template__.Core.Tests/` — tests and FsCheck property tests
- `scripts/` — thin `.sh` wrappers; tested `.mts` logic lives in `scripts/lib/`
- `tools/mutation/` — Stryker.NET config, README and `run.sh`
- `.config/dotnet-tools.json` — pinned local tools (Roslyn LSP, dotnet-stryker)
- `.defined.json` — `defined` gate configuration and coverage floors
- `.githooks/` — git hooks (installed by `dev-setup.sh`)
- `.github/workflows/` — `defined--verify.yml` (managed) and `dotnet--verify.yml`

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
`FORMAT_APPLY`. Coverage floors and mutation thresholds live in `.defined.json` and
`tools/mutation/stryker-config.json` respectively.
