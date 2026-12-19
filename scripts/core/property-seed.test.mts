import assert from "node:assert/strict";
import { test } from "node:test";

import { PROPERTY_PIN, resolveSeed } from "./property-seed.mts";

test("resolveSeed_ValidOverride_ReturnsOverrideValue", () => {
    // Act
    const seed = resolveSeed({
        env: { PROPERTY_SEED: "42" },
        random: () => 0.5,
    });

    // Assert
    assert.equal(seed, 42);
});

test("resolveSeed_InvalidOverride_Throws", () => {
    // Act & Assert
    assert.throws(
        () =>
            resolveSeed({
                env: { PROPERTY_SEED: "not-a-number" },
                random: () => 0.5,
            }),
        /PROPERTY_SEED must be a non-negative integer/u,
    );
});

const MALFORMED_OVERRIDES = [
    { label: "Empty", value: "" },
    { label: "Whitespace", value: " " },
    { label: "Negative", value: "-1" },
    { label: "Decimal", value: "1.5" },
    { label: "LeadingText", value: "abc42" },
    { label: "TrailingText", value: "42abc" },
    { label: "TrailingSpace", value: "42 " },
];

// Why not use property here: the malformed shapes are fixed validation boundary cases, not a law over generated strings.
for (const row of MALFORMED_OVERRIDES) {
    test(`resolveSeed_InvalidOverride${row.label}_Throws`, () => {
        // Act & Assert
        assert.throws(
            () =>
                resolveSeed({
                    env: { PROPERTY_SEED: row.value },
                    random: () => 0.5,
                }),
            /PROPERTY_SEED must be a non-negative integer/u,
        );
    });
}

test("resolveSeed_CiPin_ReturnsCommittedPin", () => {
    // Act
    const seeds = [
        resolveSeed({ env: { CI: "true" }, random: () => 0.5 }),
        resolveSeed({ env: { TF_BUILD: "True" }, random: () => 0.5 }),
    ];

    // Assert
    assert.deepEqual(seeds, [PROPERTY_PIN, PROPERTY_PIN]);
});

test("resolveSeed_LocalRandom_ReturnsFlooredDraw", () => {
    // Act
    const seed = resolveSeed({ env: {}, random: () => 0.5 });

    // Assert
    assert.equal(seed, 1073741823);
});
