import assert from "node:assert/strict";
import { test } from "node:test";

import { randomUnit } from "./random.mts";

// Why use randomness here: the adapter's contract is one draw from Math.random; the test substitutes a fixed draw and restores it.
test("randomUnit_SubstitutedDraw_ReturnsThePlatformDraw", () => {
    // Arrange
    const original = Math.random;
    Math.random = () => 0.25;
    try {
        // Act
        const draw = randomUnit();

        // Assert
        assert.equal(draw, 0.25);
    } finally {
        Math.random = original;
    }
});
