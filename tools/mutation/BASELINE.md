# Mutation audit baseline

Generated from the Stryker JSON reports, fresh lcov and run log under `.mutation-testing/`
by `npm --prefix tools/mutation run mutation:baseline`. Raw reports remain
gitignored; compare later audits against these counts.

Audit commands: `./tools/mutation/run-audit.sh` or
`./tools/mutation/run-container.sh`; individual steps are
`npm --prefix tools/mutation run mutation:coverage`, `mutation:scripts`,
`mutation:summary` and `mutation:baseline`.

## .NET audit

| Target   | Created | Ignored | Tested | Killed | Survived | Timeout | No coverage | Errors |  Score |
| -------- | ------: | ------: | -----: | -----: | -------: | ------: | ----------: | -----: | -----: |
| Core     |      76 |      16 |     60 |     44 |       11 |       0 |           0 |      5 |  80.00 |
| Adapters |       7 |       2 |      5 |      5 |        0 |       0 |           0 |      0 | 100.00 |

Ignored mutants are skipped before the test run; errors are excluded from
the score.

## Script audit

- **Scope:** 23 source files, 2038 mutants.
- **Test selection:** 26 test files.
- **Result:** 1966 killed, 70 survived, 2 timeout, 0 no coverage, 0 errors.
- **Scores:** 96.57% total, 96.57% covered, 96.47% strict kills (timeouts excluded).
- **Dry-run net:** 414 ms (the timeout comparison input).
- **Timeout fan-out:** coveredBy median 1.5, p90 2, max 2 (n=2).

| Module                   |  Mutants |   Killed | Survived | Timeout | No cov |      Score |    Covered | Survivor lines | Covered survivor lines |
| ------------------------ | -------: | -------: | -------: | ------: | -----: | ---------: | ---------: | -------------: | ---------------------: |
| `scripts/adapters`       |      109 |      107 |        1 |       1 |      0 |     99.08% |     99.08% |              1 |                      1 |
| `env.mts`                |        2 |        2 |        0 |       0 |      0 |    100.00% |    100.00% |              0 |                      0 |
| `fs.mts`                 |       35 |       34 |        1 |       0 |      0 |     97.14% |     97.14% |              1 |                      1 |
| `main-module.mts`        |       17 |       17 |        0 |       0 |      0 |    100.00% |    100.00% |              0 |                      0 |
| `paths.mts`              |        2 |        2 |        0 |       0 |      0 |    100.00% |    100.00% |              0 |                      0 |
| `process.mts`            |       29 |       29 |        0 |       0 |      0 |    100.00% |    100.00% |              0 |                      0 |
| `random.mts`             |        1 |        1 |        0 |       0 |      0 |    100.00% |    100.00% |              0 |                      0 |
| `subprocess.mts`         |       23 |       22 |        0 |       1 |      0 |    100.00% |    100.00% |              0 |                      0 |
| `scripts/core`           |     1929 |     1859 |       69 |       1 |      0 |     96.42% |     96.42% |             51 |                     51 |
| `clean.mts`              |      133 |      129 |        4 |       0 |      0 |     96.99% |     96.99% |              3 |                      3 |
| `command.mts`            |        2 |        2 |        0 |       0 |      0 |    100.00% |    100.00% |              0 |                      0 |
| `dev-setup.mts`          |      515 |      510 |        5 |       0 |      0 |     99.03% |     99.03% |              5 |                      5 |
| `dotnet-format.mts`      |       72 |       70 |        2 |       0 |      0 |     97.22% |     97.22% |              2 |                      2 |
| `env-file.mts`           |       70 |       68 |        2 |       0 |      0 |     97.14% |     97.14% |              1 |                      1 |
| `mutation-audit.mts`     |       98 |       97 |        1 |       0 |      0 |     98.98% |     98.98% |              1 |                      1 |
| `mutation-commands.mts`  |      126 |      109 |       17 |       0 |      0 |     86.51% |     86.51% |              8 |                      8 |
| `mutation-container.mts` |      148 |      138 |       10 |       0 |      0 |     93.24% |     93.24% |             10 |                     10 |
| `mutation-report.mts`    |      560 |      535 |       25 |       0 |      0 |     95.54% |     95.54% |             19 |                     19 |
| `mutation.mts`           |       37 |       37 |        0 |       0 |      0 |    100.00% |    100.00% |              0 |                      0 |
| `ordering.mts`           |       10 |       10 |        0 |       0 |      0 |    100.00% |    100.00% |              0 |                      0 |
| `paths.mts`              |       15 |       12 |        2 |       1 |      0 |     86.67% |     86.67% |              1 |                      1 |
| `property-seed.mts`      |       23 |       23 |        0 |       0 |      0 |    100.00% |    100.00% |              0 |                      0 |
| `tool-bin.mts`           |       11 |       11 |        0 |       0 |      0 |    100.00% |    100.00% |              0 |                      0 |
| `tree.mts`               |       28 |       28 |        0 |       0 |      0 |    100.00% |    100.00% |              0 |                      0 |
| `verify.mts`             |       81 |       80 |        1 |       0 |      0 |     98.77% |     98.77% |              1 |                      1 |
| **All**                  | **2038** | **1966** |   **70** |   **2** |  **0** | **96.57%** | **96.57%** |          **—** |                  **—** |

Survivors are audit follow-up, not a gate failure; triage by survivor cluster
rather than relying on the aggregate score alone.
