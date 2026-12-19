# Adapters

The thin effect layer of the template. Each type implements a port owned by
Core and adapts one concrete capability (a writer, a clock, a file system...)
supplied by the composition root.

## Contract

- **Adapters are wired, not decided.** No business rules and no pure helpers
  here; move decisions into `../__dotnet_template__.Core/`. An adapter method
  should do little more than translate a call into one effect.
- **Inject every effect.** Take the writer, clock (`TimeProvider`) or random
  source as a constructor parameter. Never reach for `Console.Out`,
  `DateTime.Now`/`UtcNow`, `DateTimeOffset.Now`/`UtcNow` or `System.Random`
  (banned at compile time by `BannedSymbols.txt`).
- **Direction is one-way.** This project references Core and implements its
  ports; Core never references this project. The project reference and the
  architecture tests enforce the direction.
- **Public API is documented.** `CS1591` is a build error with warnings as
  errors: every public type and member carries useful XML docs.

## Layout

- `TextWriterGreetingSink.cs` — implements `IGreetingSink` over an injected
  `TextWriter` (with an optional explicit line ending).
- `../__dotnet_template__.Adapters.Tests/` (from this folder:
  `../../tests/...`) — in-process, observable-effect tests and an FsCheck law
  with a canary for the sink contract.
- `../__dotnet_template__.Architecture.Tests/` — dependency direction and Core
  purity rules.

## Checks

```bash
./scripts/verify.sh            # script tests, format, build, tests
defined comply                 # full gate, 100% line/branch coverage
./tools/mutation/run.sh        # audit-only Stryker.NET runs (Core + Adapters)
```
