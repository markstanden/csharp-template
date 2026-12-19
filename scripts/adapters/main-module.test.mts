import assert from "node:assert/strict";
import { test } from "node:test";

import { isMainModuleEntry } from "./main-module.mts";

test("isMainModuleEntry_UndefinedEntry_ReturnsFalse", () => {
    // Act
    const isMain = isMainModuleEntry(undefined, import.meta.url);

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
