import assert from "node:assert/strict";
import { test } from "node:test";

import { parseMutationConcurrency } from "./mutation-concurrency.mts";

test("parseMutationConcurrency_Undefined_ReturnsDefault", () => {
    // Act & Assert
    assert.deepEqual(parseMutationConcurrency(undefined), {
        kind: "ok",
        concurrency: 4,
    });
});

test("parseMutationConcurrency_Empty_ReturnsDefault", () => {
    // Act & Assert
    assert.deepEqual(parseMutationConcurrency(""), {
        kind: "ok",
        concurrency: 4,
    });
});

test("parseMutationConcurrency_PositiveInteger_ReturnsParsedNumber", () => {
    // Act & Assert
    assert.deepEqual(parseMutationConcurrency("8"), {
        kind: "ok",
        concurrency: 8,
    });
});

// Why not use property here: fixed parser boundaries pin the regex and safe-integer branches; generated digits would mostly exercise the same success path.
const INVALID_CONCURRENCY_CASES = [
    { raw: "0", scenario: "Zero" },
    { raw: "-1", scenario: "Negative" },
    { raw: "4.5", scenario: "Fractional" },
    { raw: "8x", scenario: "TrailingText" },
    { raw: " 8", scenario: "LeadingSpace" },
    { raw: "08", scenario: "LeadingZero" },
    {
        raw: "99999999999999999999",
        scenario: "OverflowingSafeInteger",
    },
];

for (const { raw, scenario } of INVALID_CONCURRENCY_CASES) {
    test(`parseMutationConcurrency_${scenario}_ReturnsError`, () => {
        // Act & Assert
        assert.deepEqual(parseMutationConcurrency(raw), {
            kind: "error",
            message: `MUTATION_CONCURRENCY must be a positive integer; got: ${raw}`,
        });
    });
}
