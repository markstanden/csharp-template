import assert from "node:assert/strict";
import {
    mkdtempSync,
    realpathSync,
    rmSync,
    symlinkSync,
    writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

import { isMainModuleEntry } from "./main-module.mts";

test("isMainModuleEntry_UndefinedEntry_ReturnsFalse", () => {
    // Act
    const isMain = isMainModuleEntry(undefined, import.meta.url);

    // Assert
    assert.equal(isMain, false);
});

test("isMainModuleEntry_EmptyEntry_ReturnsFalseEvenWhenUrlMatches", () => {
    // Act
    const isMain = isMainModuleEntry("", pathToFileURL(resolve("")).href);

    // Assert
    assert.equal(isMain, false);
});

test("isMainModuleEntry_CurrentModule_ReturnsTrue", () => {
    // Act
    const isMain = isMainModuleEntry(import.meta.filename, import.meta.url);

    // Assert
    assert.equal(isMain, true);
});

test("isMainModuleEntry_AnotherModule_ReturnsFalse", () => {
    // Act
    const isMain = isMainModuleEntry(
        "/tmp/another-module.mts",
        import.meta.url,
    );

    // Assert
    assert.equal(isMain, false);
});

test("isMainModuleEntry_MissingEntry_ReturnsFalse", () => {
    // Act
    const isMain = isMainModuleEntry(
        "/definitely/missing/module.mts",
        import.meta.url,
    );

    // Assert
    assert.equal(isMain, false);
});

// Why use real-filesystem here: entry-point detection resolves real symlinks; a temporary symlink proves both URL comparisons.
test("isMainModuleEntry_SymlinkEntry_MatchesEitherEntryOrCanonicalUrl", () => {
    // Arrange
    const root = mkdtempSync(join(tmpdir(), "main-module-"));
    try {
        const target = join(root, "target.mts");
        const link = join(root, "link.mts");
        writeFileSync(target, "");
        symlinkSync(target, link);

        // Act
        const matched = [
            isMainModuleEntry(link, pathToFileURL(link).href),
            isMainModuleEntry(link, pathToFileURL(realpathSync(target)).href),
        ];

        // Assert
        assert.deepEqual(matched, [true, true]);
    } finally {
        rmSync(root, { recursive: true, force: true });
    }
});
