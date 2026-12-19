# Core

The pure decision layer of the template. It owns the domain contract and the
ports that describe the effects the shell must provide; it never performs an
effect itself.

## Contract

- **No I/O, no vendor SDKs.** The architecture tests reject dependencies on
  `System.IO`, `System.Net.Http`, `System.Data`, `System.Net.Sockets` and the
  Adapters namespace.
- **No ambient clock or randomness.** `BannedSymbols.txt` bans
  `DateTime.Now`/`UtcNow`, `DateTimeOffset.Now`/`UtcNow` and `System.Random`
  at compile time. Take a value or a Core-owned port instead; implement the
  port in Adapters.
- **Ports are owned here.** A port is an interface describing what the shell
  must do (`IGreetingSink` is the example). Adapters depends on this project;
  this project never depends on Adapters.
- **Public API is documented.** `CS1591` is a build error with warnings as
  errors: every public type and member carries useful XML docs.

## Layout

- `Greeter.cs` — the pure greeting contract (example domain logic) plus the
  `IGreetingSink` port.
- `../__dotnet_template__.Core.Tests/` (from this folder: `../../tests/...`) —
  named examples in `GreeterTests.cs` and FsCheck laws with a canary in
  `GreeterPropertyTests.cs`.
- `../__dotnet_template__.Architecture.Tests/` — the dependency and purity
  rules named above.

## Checks

```bash
./scripts/verify.sh            # script tests, format, build, tests
defined comply                 # full gate, 100% line/branch coverage
./tools/mutation/run.sh        # audit-only Stryker.NET run (Core target)
```
