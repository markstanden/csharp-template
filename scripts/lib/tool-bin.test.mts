import assert from "node:assert/strict";
import { test } from "node:test";

import { findExecutable, isExecutableFile } from "./tool-bin.mts";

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

test("isExecutableFile_CurrentNodeExecutable_ReturnsTrue", () => {
    // Act
    const executable = isExecutableFile(process.execPath);

    // Assert
    assert.equal(executable, true, process.execPath);
});

test("isExecutableFile_MissingFile_ReturnsFalse", () => {
    // Act
    const executable = isExecutableFile("/definitely/missing/tool");

    // Assert
    assert.equal(executable, false);
});
