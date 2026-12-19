import assert from "node:assert/strict";
import { test } from "node:test";

import { findExecutable } from "./tool-bin.mts";

test("findExecutable_MultiplePathEntries_ReturnsFirstExecutable", () => {
    // Arrange
    const target = "/second/tool";

    // Act
    const found = findExecutable(
        "tool",
        "/first:/second:/third",
        (candidate) => candidate === target,
    );

    // Assert
    assert.equal(found, target);
});

test("findExecutable_NoMatchingEntry_ReturnsNull", () => {
    // Arrange
    const pathValue = "/first:/second";

    // Act
    const found = findExecutable("tool", pathValue, () => false);

    // Assert
    assert.equal(found, null);
});

test("findExecutable_EmptyPathEntries_AreSkipped", () => {
    // Arrange
    const seen: string[] = [];

    // Act
    const found = findExecutable("tool", ":/first::/second:", (candidate) => {
        seen.push(candidate);
        return false;
    });

    // Assert
    assert.deepEqual(
        { found, seen },
        { found: null, seen: ["/first/tool", "/second/tool"] },
    );
});

test("findExecutable_TrailingSlashEntry_ReturnsJoinedCandidate", () => {
    // Arrange
    const seen: string[] = [];

    // Act
    const found = findExecutable("tool", "/first/", (candidate) => {
        seen.push(candidate);
        return true;
    });

    // Assert
    assert.deepEqual(
        { found, seen },
        { found: "/first/tool", seen: ["/first/tool"] },
    );
});
