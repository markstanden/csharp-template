import assert from "node:assert/strict";
import { resolve } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

import { repoRootFromModule } from "./paths.mts";

test("repoRootFromModule_EntryUnderScriptsLib_ReturnsRepositoryRoot", () => {
    // Arrange
    const metaUrl = pathToFileURL(resolve("/repo/scripts/lib/clean.mts")).href;

    // Act
    const root = repoRootFromModule(metaUrl);

    // Assert
    assert.equal(root, resolve("/repo"));
});
