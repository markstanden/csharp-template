# Rules

The template's sample domain: formatting and delivering a greeting line.

## Core (`src/<Name>.Core`)

- `Greeter.Greeter(prefix = "Hello")` — creates a greeter whose messages start
  with `prefix`.
- `Greeter.Greet(name)` — returns `"{prefix}, {name}!"`.
    - `name` must contain a non-whitespace character; otherwise
      `ArgumentException` is thrown whose message names `name` and the
      empty-string rule.
- `IGreetingSink.Write(message)` — the port through which a formatted greeting
  line is delivered; implemented by an adapter.

## Adapters (`src/<Name>.Adapters`)

- `TextWriterGreetingSink(writer, lineEnding = null)` — implements
  `IGreetingSink` over an injected `TextWriter`.
    - `writer` must not be null (`ArgumentNullException`, parameter `writer`).
    - `Write(message)` writes the verbatim message followed by `lineEnding`, or
      the writer's `NewLine` when `lineEnding` is omitted or null.
    - `message` must not be null (`ArgumentNullException`, parameter `message`).

## Script tooling

- `scripts/core` holds pure decisions; `scripts/adapters` owns every ambient
  effect; `scripts/lib` is the thin entry wiring behind `scripts/*.sh`.
- The behaviour and contracts are documented in the per-folder `README.md` and
  `AGENTS.md` files, and the gate enforces them through the purity frontier,
  coverage floors and extra architecture tests.
