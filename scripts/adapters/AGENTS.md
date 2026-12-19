# AGENTS.md — script adapters

_Project-local rules; repo-wide rules live in the root `AGENTS.md`._

- One capability per adapter file; only this directory may import effectful
  `node:*` built-ins (`node:fs`, `node:child_process`, `node:console`,
  `node:timers`, etc.). Add the file and its capabilities to `.defined.json`
  `purity.effects.allow` in the same change.
- Keep every top-level function reaching its declared capability. No pure
  helpers or formatting here — move them to `../core/` (`adapter-surface`).
- Do not call ambient globals directly outside the owning adapter; core and
  `scripts/lib` wiring compose adapters through their exported functions.
- Tests must prove the observable effect, not shape or keys. Prefer an injected
  fake; where the effect is the subject (a temporary file, a child process, a
  real stream), add a `// Why use ... here:` note and clean up in `finally`.
- Read `~/.config/opencode/TESTING.md` before writing a test. Keep node
  coverage at 100% line/branch/function per file (`.defined.json`); cover both
  arms of any branch with deterministic tests.
- Keep `README.md` here current; update `.defined.json` and the root README
  layout index when an adapter or capability is added.
- Run `./scripts/verify.sh` and `defined comply` before committing.
