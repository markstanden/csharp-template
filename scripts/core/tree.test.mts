import assert from "node:assert/strict";
import { test } from "node:test";

import {
    collectTreeEntries,
    type DirectoryEntry,
    type TreeEntry,
} from "./tree.mts";

function entry(
    name: string,
    kind: "file" | "directory" | "other",
): DirectoryEntry {
    return {
        name,
        isDirectory: () => kind === "directory",
        isFile: () => kind === "file",
    };
}

test("collectTreeEntries_NestedDirectoriesAndExclusions_ReturnsTreeEntries", () => {
    // Arrange
    const listings: Record<string, readonly DirectoryEntry[]> = {
        "/repo": [
            entry("src", "directory"),
            entry(".git", "directory"),
            entry("README.md", "file"),
            entry("link", "other"),
        ],
        "/repo/src": [entry("App.cs", "file"), entry("bin", "directory")],
        "/repo/src/bin": [entry("stale.dll", "file")],
    };

    // Act
    const entries: TreeEntry[] = collectTreeEntries({
        root: "/repo",
        listDirectory: (path) => listings[path] ?? [],
        excluded: new Set([".git", "bin"]),
    });

    // Assert
    assert.deepEqual(entries, [
        { path: "src", kind: "directory" },
        { path: "src/App.cs", kind: "file" },
        { path: "README.md", kind: "file" },
    ]);
});
