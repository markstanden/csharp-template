import assert from "node:assert/strict";
import { test } from "node:test";

import { compareCodeUnits } from "./ordering.mts";

test("compareCodeUnits_OrderedEqualReversed_ReturnsSign", () => {
    // Act
    const compared = [
        Math.sign(compareCodeUnits("B", "a")),
        compareCodeUnits("same", "same"),
        Math.sign(compareCodeUnits("a", "B")),
    ];

    // Assert
    assert.deepEqual(compared, [-1, 0, 1]);
});
