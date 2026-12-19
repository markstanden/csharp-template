import assert from "node:assert/strict";
import { test } from "node:test";

import {
    compareModulePaths,
    renderMutationBaseline,
    type MutationBaselineReports,
    type MutationReport,
} from "./mutation-report.mts";

function report(
    files: MutationReport["files"],
    testFiles: MutationReport["testFiles"] = {},
): MutationReport {
    return { files, testFiles };
}

function mutants(
    ...statuses: readonly string[]
): MutationReport["files"][string] {
    return { mutants: statuses.map((status) => ({ status })) };
}

test("renderMutationBaseline_MixedReports_RendersCountsScoresAndModuleTable", () => {
    // Arrange
    const reports: MutationBaselineReports = {
        core: report({
            "src/Core/Greeter.cs": mutants("Killed", "Ignored"),
        }),
        adapters: report({
            "src/Adapters/Sink.cs": mutants(
                "Killed",
                "Survived",
                "Timeout",
                "NoCoverage",
                "RuntimeError",
            ),
        }),
        scripts: report(
            {
                "scripts/core/clean.mts": mutants("Survived"),
                "scripts/adapters/env.mts": mutants("Killed"),
                "scripts/core/paths.mts": mutants("Killed", "Timeout"),
            },
            {
                "scripts/core/clean.test.mts": {},
                "scripts/adapters/env.test.mts": {},
            },
        ),
    };

    // Act
    const markdown = renderMutationBaseline(reports);

    // Assert
    assert.equal(
        markdown,
        [
            "# Mutation audit baseline",
            "",
            "Generated from the Stryker JSON reports under `.mutation-testing/` by",
            "`npm --prefix tools/mutation run mutation:baseline`. Raw reports remain",
            "gitignored; compare later audits against these counts.",
            "",
            "Audit commands: `./tools/mutation/run.sh` (Stryker.NET) and",
            "`npm --prefix tools/mutation run mutation:scripts` (StrykerJS).",
            "",
            "## .NET audit",
            "",
            "| Target   | Created | Ignored | Tested | Killed | Survived | Timeout | No coverage | Errors |  Score |",
            "| -------- | ------: | ------: | -----: | -----: | -------: | ------: | ----------: | -----: | -----: |",
            "| Core     |       2 |       1 |      1 |      1 |        0 |       0 |           0 |      0 | 100.00 |",
            "| Adapters |       5 |       0 |      5 |      1 |        1 |       1 |           1 |      1 |  50.00 |",
            "",
            "Ignored mutants are skipped before the test run; errors are excluded from",
            "the score.",
            "",
            "## Script audit",
            "",
            "- **Scope:** 3 source files, 4 mutants.",
            "- **Test selection:** 2 test files.",
            "- **Result:** 2 killed, 1 survived, 1 timeout, 0 no coverage, 0 runtime errors; **75.00%** total and covered score.",
            "",
            "| Module             |  Score | Killed | Timeout | Survived | No coverage | Errors |",
            "| ------------------ | -----: | -----: | ------: | -------: | ----------: | -----: |",
            "| `scripts/adapters` | 100.00 |      1 |       0 |        0 |           0 |      0 |",
            "| `env.mts`          | 100.00 |      1 |       0 |        0 |           0 |      0 |",
            "| `scripts/core`     |  66.67 |      1 |       1 |        1 |           0 |      0 |",
            "| `clean.mts`        |   0.00 |      0 |       0 |        1 |           0 |      0 |",
            "| `paths.mts`        | 100.00 |      1 |       1 |        0 |           0 |      0 |",
            "",
            "Survivors are audit follow-up, not a gate failure; triage by survivor cluster",
            "rather than relying on the aggregate score alone.",
            "",
        ].join("\n"),
    );
});

test("compareModulePaths_OrderedEqualReversed_ReturnsSign", () => {
    // Act
    const compared = [
        Math.sign(
            compareModulePaths("scripts/core/a.mts", "scripts/core/b.mts"),
        ),
        compareModulePaths("scripts/core/a.mts", "scripts/core/a.mts"),
        Math.sign(
            compareModulePaths("scripts/core/b.mts", "scripts/core/a.mts"),
        ),
    ];

    // Assert
    assert.deepEqual(compared, [-1, 0, 1]);
});

test("renderMutationBaseline_UnsortedReportPaths_SortsGroupsAndModulesAlphabetically", () => {
    // Arrange
    const reports: MutationBaselineReports = {
        core: report({}),
        adapters: report({}),
        scripts: report({
            "scripts/core/zeta.mts": mutants("Killed"),
            "scripts/core/alpha.mts": mutants("Killed"),
            "scripts/adapters/zeta.mts": mutants("Killed"),
            "scripts/adapters/alpha.mts": mutants("Killed"),
            "scripts/core/middle.mts": mutants("Killed"),
            "scripts/adapters/middle.mts": mutants("Killed"),
        }),
    };

    // Act
    const markdown = renderMutationBaseline(reports);

    // Assert
    assert.deepEqual(
        markdown
            .split("\n")
            .filter((line) => line.startsWith("| `"))
            .map((line) => line.match(/^\| `([^`]+)`/u)?.[1]),
        [
            "scripts/adapters",
            "alpha.mts",
            "middle.mts",
            "zeta.mts",
            "scripts/core",
            "alpha.mts",
            "middle.mts",
            "zeta.mts",
        ],
    );
});

test("renderMutationBaseline_PrefixDivergentGroups_SortsGroupNamesLexically", () => {
    // Arrange
    const reports: MutationBaselineReports = {
        core: report({}),
        adapters: report({}),
        scripts: report({
            "scripts/core/a.mts": mutants("Killed"),
            "scripts/core-extra/b.mts": mutants("Killed"),
        }),
    };

    // Act
    const markdown = renderMutationBaseline(reports);

    // Assert
    assert.deepEqual(
        markdown
            .split("\n")
            .filter((line) => line.startsWith("| `"))
            .map((line) => line.match(/^\| `([^`]+)`/u)?.[1]),
        ["scripts/core", "a.mts", "scripts/core-extra", "b.mts"],
    );
});

test("renderMutationBaseline_OnlyIgnoredMutants_RendersZeroScore", () => {
    // Arrange
    const ignored = report({
        "src/Core/Greeter.cs": mutants("Ignored"),
    });
    const reports: MutationBaselineReports = {
        core: ignored,
        adapters: report({}),
        scripts: report({}),
    };

    // Act
    const markdown = renderMutationBaseline(reports);

    // Assert
    assert.equal(
        markdown.split("\n").find((line) => line.startsWith("- **Result:**")),
        "- **Result:** 0 killed, 0 survived, 0 timeout, 0 no coverage, 0 runtime errors; **0.00%** total and covered score.",
    );
});
