import assert from "node:assert/strict";
import { test } from "node:test";

import { envOrDefault, parseEnvFile } from "./env-file.mts";

test("parseEnvFile_CommentsBlanksAndQuotes_AreNormalised", () => {
    // Arrange
    const text = [
        "# comment",
        "",
        "FORMAT_ANALYZER_SEVERITY=warn",
        "QUOTED='value'",
        'DOUBLE="other value"',
        "NO_EQUALS",
        "=missing-key",
        'UNCLOSED="value',
        'SHORT="',
        "SINGLE='unclosed",
        "SHORT_SINGLE='",
        "MISMATCH=\"value'",
    ].join("\n");

    // Act
    const parsed = parseEnvFile(text);

    // Assert
    assert.deepEqual(parsed, {
        FORMAT_ANALYZER_SEVERITY: "warn",
        QUOTED: "value",
        DOUBLE: "other value",
        UNCLOSED: '"value',
        SHORT: '"',
        SINGLE: "'unclosed",
        SHORT_SINGLE: "'",
        MISMATCH: "\"value'",
    });
});

test("envOrDefault_EmptyOrMissingKey_UsesFallback", () => {
    // Arrange
    const env = { EMPTY: "", PRESENT: "value" };

    // Act
    const values = [
        envOrDefault(env, "MISSING", "fallback"),
        envOrDefault(env, "EMPTY", "fallback"),
        envOrDefault(env, "PRESENT", "fallback"),
    ];

    // Assert
    assert.deepEqual(values, ["fallback", "fallback", "value"]);
});
