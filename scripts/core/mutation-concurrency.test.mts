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

// Why not use property here: fixed parser boundaries; generated digits mostly repeat the same success path.
for (const { raw, expected, scenario } of [
    { raw: "1", expected: 1, scenario: "Minimum" },
    { raw: "8", expected: 8, scenario: "Typical" },
    {
        raw: String(Number.MAX_SAFE_INTEGER),
        expected: Number.MAX_SAFE_INTEGER,
        scenario: "MaximumSafeInteger",
    },
]) {
    test(`parseMutationConcurrency_${scenario}_ReturnsParsedNumber`, () => {
        // Act
        const result = parseMutationConcurrency(raw);

        // Assert
        assert.deepEqual(result, { kind: "ok", concurrency: expected });
    });
}

// Why not use property here: fixed parser boundaries pin the regex and safe-integer branches; generated digits would mostly exercise the same success path.
const INVALID_CONCURRENCY_CASES = [
    { raw: "0", scenario: "Zero" },
    { raw: "-1", scenario: "Negative" },
    { raw: "4.5", scenario: "Fractional" },
    { raw: "8x", scenario: "TrailingText" },
    { raw: " ", scenario: "SpaceOnly" },
    { raw: "\t", scenario: "TabOnly" },
    { raw: " 8", scenario: "LeadingSpace" },
    { raw: "8 ", scenario: "TrailingSpace" },
    { raw: "08", scenario: "LeadingZero" },
    {
        raw: String(Number.MAX_SAFE_INTEGER + 1),
        scenario: "OverflowingSafeInteger",
    },
];

for (const { raw, scenario } of INVALID_CONCURRENCY_CASES) {
    test(`parseMutationConcurrency_${scenario}_ReturnsError`, () => {
        // Act
        const result = parseMutationConcurrency(raw);

        // Assert
        assert.equal(result.kind, "error");
        const message = result.kind === "error" ? result.message : "";
        assert.match(
            message,
            /^MUTATION_CONCURRENCY must be a positive integer; got: /u,
        );
        assert.equal(message.endsWith(`got: ${raw}`), true);
    });
}
