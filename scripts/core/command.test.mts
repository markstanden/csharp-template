import assert from "node:assert/strict";
import { test } from "node:test";

import { normaliseExitStatus } from "./command.mts";

test("normaliseExitStatus_ReportedOrMissingStatus_ReturnsExitCode", () => {
    // Act & Assert
    assert.deepEqual([0, 3, null].map(normaliseExitStatus), [0, 3, 1]);
});
