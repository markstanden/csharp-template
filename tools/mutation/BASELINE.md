# Mutation audit baseline

Generated from the Stryker JSON reports under `.mutation-testing/` by
`npm --prefix tools/mutation run mutation:baseline`. Raw reports remain
gitignored; compare later audits against these counts.

Audit commands: `./tools/mutation/run.sh` (Stryker.NET) and
`npm --prefix tools/mutation run mutation:scripts` (StrykerJS).

## .NET audit

| Target   | Created | Ignored | Tested | Killed | Survived | Timeout | No coverage | Errors |  Score |
| -------- | ------: | ------: | -----: | -----: | -------: | ------: | ----------: | -----: | -----: |
| Core     |       4 |       1 |      3 |      3 |        0 |       0 |           0 |      0 | 100.00 |
| Adapters |       7 |       2 |      5 |      5 |        0 |       0 |           0 |      0 | 100.00 |

Ignored mutants are skipped before the test run; errors are excluded from
the score.

## Script audit

- **Scope:** 20 source files, 1257 mutants.
- **Test selection:** 23 test files.
- **Result:** 1235 killed, 20 survived, 2 timeout, 0 no coverage, 0 runtime errors; **98.41%** total and covered score.

| Module                |  Score | Killed | Timeout | Survived | No coverage | Errors |
| --------------------- | -----: | -----: | ------: | -------: | ----------: | -----: |
| `scripts/adapters`    |  98.97 |     95 |       1 |        1 |           0 |      0 |
| `env.mts`             | 100.00 |      2 |       0 |        0 |           0 |      0 |
| `fs.mts`              |  97.14 |     34 |       0 |        1 |           0 |      0 |
| `main-module.mts`     | 100.00 |     17 |       0 |        0 |           0 |      0 |
| `paths.mts`           | 100.00 |      2 |       0 |        0 |           0 |      0 |
| `process.mts`         | 100.00 |     17 |       0 |        0 |           0 |      0 |
| `random.mts`          | 100.00 |      1 |       0 |        0 |           0 |      0 |
| `subprocess.mts`      | 100.00 |     22 |       1 |        0 |           0 |      0 |
| `scripts/core`        |  98.36 |   1140 |       1 |       19 |           0 |      0 |
| `clean.mts`           |  96.99 |    129 |       0 |        4 |           0 |      0 |
| `command.mts`         | 100.00 |      2 |       0 |        0 |           0 |      0 |
| `dev-setup.mts`       |  99.03 |    510 |       0 |        5 |           0 |      0 |
| `dotnet-format.mts`   |  97.22 |     70 |       0 |        2 |           0 |      0 |
| `env-file.mts`        |  97.14 |     68 |       0 |        2 |           0 |      0 |
| `mutation-report.mts` |  98.16 |    160 |       0 |        3 |           0 |      0 |
| `mutation.mts`        | 100.00 |     37 |       0 |        0 |           0 |      0 |
| `ordering.mts`        | 100.00 |     10 |       0 |        0 |           0 |      0 |
| `paths.mts`           |  86.67 |     12 |       1 |        2 |           0 |      0 |
| `property-seed.mts`   | 100.00 |     23 |       0 |        0 |           0 |      0 |
| `tool-bin.mts`        | 100.00 |     11 |       0 |        0 |           0 |      0 |
| `tree.mts`            | 100.00 |     28 |       0 |        0 |           0 |      0 |
| `verify.mts`          |  98.77 |     80 |       0 |        1 |           0 |      0 |

Survivors are audit follow-up, not a gate failure; triage by survivor cluster
rather than relying on the aggregate score alone.
