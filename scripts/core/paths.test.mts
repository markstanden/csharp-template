import assert from "node:assert/strict";
import { test } from "node:test";

import { joinPath } from "./paths.mts";

test("joinPath_RepositoryRootAndRelativePath_JoinsWithSingleSeparator", () => {
    // Act & Assert
    assert.deepEqual(
        [
            joinPath("/repo", "src/App.cs"),
            joinPath("/repo/", "src/App.cs"),
            joinPath("/repo///", ".env"),
        ],
        ["/repo/src/App.cs", "/repo/src/App.cs", "/repo/.env"],
    );
});
