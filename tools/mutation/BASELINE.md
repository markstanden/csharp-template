# Mutation audit baseline

Audit-only snapshot of the mutation harnesses. Raw reports remain under the
gitignored `.mutation-testing/` directory; this file records the baseline counts
so later audits can compare.

- **Date:** 2026-12-19
- **Tested commit:** `047e334`
- **Commands:**
    - `./tools/mutation/run.sh`
    - `npm --prefix tools/mutation run mutation:scripts:dry`
    - `npm --prefix tools/mutation run mutation:scripts`

## .NET audit (Stryker.NET 5.2.0, MTP runner, concurrency 4)

| Target   | Created | Ignored | Tested | Killed | Survived | Timeout | No coverage | Errors |  Score | Wall time |
| -------- | ------: | ------: | -----: | -----: | -------: | ------: | ----------: | -----: | -----: | --------: |
| Core     |       4 |       1 |      3 |      3 |        0 |       0 |           0 |      0 | 100.0% |     17.3s |
| Adapters |       7 |       2 |      5 |      5 |        0 |       0 |           0 |      0 | 100.0% |     16.1s |

Ignored mutants were removed by the block-already-covered filter before testing.

## Script audit (StrykerJS 10.1.1, tap runner, concurrency 4)

- **Scope:** 18 source files, 1,085 mutants.
- **Test selection:** `scripts/core/*.test.mts`, `scripts/adapters/*.test.mts`
  (21 tests).
- **Result:** 880 killed, 202 survived, 2 timeout, 0 no coverage, 1 runtime
  error; **81.37%** total and covered score; 39s.

| Module              | Score | Killed | Timeout | Survived | No coverage | Errors |
| ------------------- | ----: | -----: | ------: | -------: | ----------: | -----: |
| `scripts/adapters`  | 81.44 |     78 |       1 |       18 |           0 |      1 |
| `env.mts`           | 100.0 |      1 |       0 |        0 |           0 |      1 |
| `fs.mts`            | 91.43 |     32 |       0 |        3 |           0 |      0 |
| `main-module.mts`   | 64.71 |     11 |       0 |        6 |           0 |      0 |
| `paths.mts`         | 100.0 |      2 |       0 |        0 |           0 |      0 |
| `process.mts`       | 88.24 |     15 |       0 |        2 |           0 |      0 |
| `random.mts`        | 100.0 |      1 |       0 |        0 |           0 |      0 |
| `subprocess.mts`    | 70.83 |     16 |       1 |        7 |           0 |      0 |
| `scripts/core`      | 81.36 |    802 |       1 |      184 |           0 |      0 |
| `clean.mts`         | 80.45 |    107 |       0 |       26 |           0 |      0 |
| `command.mts`       | 100.0 |      2 |       0 |        0 |           0 |      0 |
| `dev-setup.mts`     | 81.89 |    425 |       0 |       94 |           0 |      0 |
| `dotnet-format.mts` | 72.22 |     52 |       0 |       20 |           0 |      0 |
| `env-file.mts`      | 81.43 |     57 |       0 |       13 |           0 |      0 |
| `mutation.mts`      | 72.97 |     27 |       0 |       10 |           0 |      0 |
| `paths.mts`         | 86.67 |     12 |       1 |        2 |           0 |      0 |
| `property-seed.mts` | 91.30 |     21 |       0 |        2 |           0 |      0 |
| `tool-bin.mts`      | 100.0 |     11 |       0 |        0 |           0 |      0 |
| `tree.mts`          | 100.0 |     28 |       0 |        0 |           0 |      0 |
| `verify.mts`        | 77.92 |     60 |       0 |       17 |           0 |      0 |

Survivors are audit follow-up, not a gate failure; triage by survivor cluster
rather than relying on the aggregate score alone.
