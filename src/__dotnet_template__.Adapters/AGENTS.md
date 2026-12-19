# AGENTS.md — Adapters

_Project-local rules; repo-wide rules live in the root `AGENTS.md`._

- Keep this project thin: implement Core ports, translate to one capability,
  and stop. Decisions and pure helpers belong in `../__dotnet_template__.Core/`.
- Inject effects through constructors (`TextWriter`, `TimeProvider`, random
  source). Never use ambient `Console`, `DateTime.*Now`, `DateTimeOffset.*Now` or
  `System.Random`; the banned-API analyser fails the build.
- Keep the reference one-way (`Adapters` → `Core`); never add a Core reference
  back to Adapters.
- Public members need XML docs (`CS1591` fails the build): state the effect,
  parameters and exceptions.
- Tests assert the observable effect (what was written, the instant returned),
  not exported names, keys or `typeof` shape; use an in-memory fake such as
  `StringWriter`, not the real console or file system. Pair property laws with
  named examples and a canary where the adapter contract states a law.
  Read `~/.config/opencode/TESTING.md` before writing a test.
- Coverage floors are 100% line and branch per file (`.defined.json`); add the
  deterministic case for a branch and never lower the floor.
- New NuGet dependencies go through central package management: version in
  `Directory.Packages.props`, versionless `PackageReference` in the csproj.
- Update the root README and `RULES.md` when a port or adapter contract changes.
- Run `./scripts/verify.sh` and `defined comply` before committing.
