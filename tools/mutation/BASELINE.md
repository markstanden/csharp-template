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

- **Scope:** 19 source files, 1262 mutants.
- **Test selection:** 22 test files.
- **Result:** 1066 killed, 193 survived, 2 timeout, 0 no coverage, 1 runtime errors; **84.69%** total and covered score.

| Module                |  Score | Killed | Timeout | Survived | No coverage | Errors |
| --------------------- | -----: | -----: | ------: | -------: | ----------: | -----: |
| `scripts/adapters`    |  83.51 |     80 |       1 |       16 |           0 |      1 |
| `env.mts`             | 100.00 |      1 |       0 |        0 |           0 |      1 |
| `fs.mts`              |  91.43 |     32 |       0 |        3 |           0 |      0 |
| `main-module.mts`     |  64.71 |     11 |       0 |        6 |           0 |      0 |
| `paths.mts`           | 100.00 |      2 |       0 |        0 |           0 |      0 |
| `process.mts`         | 100.00 |     17 |       0 |        0 |           0 |      0 |
| `random.mts`          | 100.00 |      1 |       0 |        0 |           0 |      0 |
| `subprocess.mts`      |  70.83 |     16 |       1 |        7 |           0 |      0 |
| `scripts/core`        |  84.79 |    986 |       1 |      177 |           0 |      0 |
| `clean.mts`           |  83.46 |    111 |       0 |       22 |           0 |      0 |
| `command.mts`         | 100.00 |      2 |       0 |        0 |           0 |      0 |
| `dev-setup.mts`       |  83.24 |    432 |       0 |       87 |           0 |      0 |
| `dotnet-format.mts`   |  72.22 |     52 |       0 |       20 |           0 |      0 |
| `env-file.mts`        |  94.29 |     66 |       0 |        4 |           0 |      0 |
| `mutation-report.mts` |  91.33 |    158 |       0 |       15 |           0 |      0 |
| `mutation.mts`        |  72.97 |     27 |       0 |       10 |           0 |      0 |
| `paths.mts`           |  86.67 |     12 |       1 |        2 |           0 |      0 |
| `property-seed.mts`   | 100.00 |     23 |       0 |        0 |           0 |      0 |
| `tool-bin.mts`        | 100.00 |     11 |       0 |        0 |           0 |      0 |
| `tree.mts`            | 100.00 |     28 |       0 |        0 |           0 |      0 |
| `verify.mts`          |  79.01 |     64 |       0 |       17 |           0 |      0 |

Survivors are audit follow-up, not a gate failure; triage by survivor cluster
rather than relying on the aggregate score alone.
