import assert from "node:assert/strict";
import { test } from "node:test";

import { parseConcurrency, selectTestFiles } from "./stryker-config.mjs";

test("parseConcurrency returns default four when unset or empty", () => {
    // Act
    const values = [parseConcurrency(undefined), parseConcurrency("")];

    // Assert
    assert.deepEqual(values, [4, 4]);
});

test("parseConcurrency returns the worker count for a positive integer", () => {
    // Act & Assert
    assert.equal(parseConcurrency("16"), 16);
});

// Why not use property here: fixed invalid concurrency inputs, not a law
const INVALID_CONCURRENCY = [
    "0",
    "-1",
    "abc",
    "1.5",
    " ",
    " 16",
    "16 ",
    "9007199254740992",
];

for (const raw of INVALID_CONCURRENCY) {
    test(`parseConcurrency throws a diagnostic when given ${JSON.stringify(raw)}`, () => {
        // Act & Assert
        assert.throws(() => parseConcurrency(raw), {
            name: "TypeError",
            message: `MUTATION_CONCURRENCY must be a positive integer; got: ${raw}`,
        });
    });
}

test("selectTestFiles removes named exclusions", () => {
    // Arrange
    const gitFiles = [
        "scripts/core/a.test.mts",
        "scripts/core/excluded.test.mts",
    ].join("\n");

    // Act
    const files = selectTestFiles({
        gitFiles,
        excludedTests: new Set(["scripts/core/excluded.test.mts"]),
    });

    // Assert
    assert.deepEqual(files, ["scripts/core/a.test.mts"]);
});

test("selectTestFiles trims paths and drops blank or whitespace lines", () => {
    // Arrange
    const gitFiles =
        "  scripts/core/a.test.mts  \n\n   \nscripts/core/b.test.mts\n";

    // Act
    const files = selectTestFiles({ gitFiles, excludedTests: new Set() });

    // Assert
    assert.deepEqual(files, [
        "scripts/core/a.test.mts",
        "scripts/core/b.test.mts",
    ]);
});

test("selectTestFiles sorts paths in codepoint order", () => {
    // Arrange
    const gitFiles = [
        "scripts/core/b.test.mts",
        "scripts/core/a.test.mts",
        "scripts/core/B.test.mts",
        "scripts/core/a.test.mts",
    ].join("\n");

    // Act
    const files = selectTestFiles({ gitFiles, excludedTests: new Set() });

    // Assert
    assert.deepEqual(files, [
        "scripts/core/B.test.mts",
        "scripts/core/a.test.mts",
        "scripts/core/a.test.mts",
        "scripts/core/b.test.mts",
    ]);
});
