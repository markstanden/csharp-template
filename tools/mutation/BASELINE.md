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

- **Scope:** 23 source files, 1928 mutants.
- **Test selection:** 26 test files.
- **Result:** 1833 killed, 93 survived, 2 timeout, 0 no coverage, 0 runtime errors.
- **Scores:** 95.18% total, 95.18% covered, 95.07% strict kills (timeouts excluded).
- **Dry-run net:** 448 ms (the timeout comparison input).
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
| `scripts/core`           |     1819 |     1726 |       92 |       1 |      0 |     94.94% |     94.94% |             67 |                     67 |
| `clean.mts`              |      133 |      129 |        4 |       0 |      0 |     96.99% |     96.99% |              3 |                      3 |
| `command.mts`            |        2 |        2 |        0 |       0 |      0 |    100.00% |    100.00% |              0 |                      0 |
| `dev-setup.mts`          |      515 |      510 |        5 |       0 |      0 |     99.03% |     99.03% |              5 |                      5 |
| `dotnet-format.mts`      |       72 |       70 |        2 |       0 |      0 |     97.22% |     97.22% |              2 |                      2 |
| `env-file.mts`           |       70 |       68 |        2 |       0 |      0 |     97.14% |     97.14% |              1 |                      1 |
| `mutation-audit.mts`     |       98 |       95 |        3 |       0 |      0 |     96.94% |     96.94% |              2 |                      2 |
| `mutation-commands.mts`  |       68 |       51 |       17 |       0 |      0 |     75.00% |     75.00% |              7 |                      7 |
| `mutation-container.mts` |      148 |      137 |       11 |       0 |      0 |     92.57% |     92.57% |             11 |                     11 |
| `mutation-report.mts`    |      508 |      463 |       45 |       0 |      0 |     91.14% |     91.14% |             34 |                     34 |
| `mutation.mts`           |       37 |       37 |        0 |       0 |      0 |    100.00% |    100.00% |              0 |                      0 |
| `ordering.mts`           |       10 |       10 |        0 |       0 |      0 |    100.00% |    100.00% |              0 |                      0 |
| `paths.mts`              |       15 |       12 |        2 |       1 |      0 |     86.67% |     86.67% |              1 |                      1 |
| `property-seed.mts`      |       23 |       23 |        0 |       0 |      0 |    100.00% |    100.00% |              0 |                      0 |
| `tool-bin.mts`           |       11 |       11 |        0 |       0 |      0 |    100.00% |    100.00% |              0 |                      0 |
| `tree.mts`               |       28 |       28 |        0 |       0 |      0 |    100.00% |    100.00% |              0 |                      0 |
| `verify.mts`             |       81 |       80 |        1 |       0 |      0 |     98.77% |     98.77% |              1 |                      1 |
| **All**                  | **1928** | **1833** |   **93** |   **2** |  **0** | **95.18%** | **95.18%** |          **—** |                  **—** |

Survivors are audit follow-up, not a gate failure; triage by survivor cluster
rather than relying on the aggregate score alone.
