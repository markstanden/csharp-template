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
