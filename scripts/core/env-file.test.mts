import assert from "node:assert/strict";
import { test } from "node:test";

import { envOrDefault, parseEnvFile } from "./env-file.mts";

test("parseEnvFile_CommentsBlanksAndQuotes_AreNormalised", () => {
    // Arrange
    const text = [
        "# comment",
        "# KEY=commented",
        "  # INDENTED=commented",
        "",
        "FORMAT_ANALYZER_SEVERITY=warn",
        " PAD_KEY = padded value ",
        "QUOTED='value'",
        'DOUBLE="other value"',
        'EMPTY_DOUBLE=""',
        "EMPTY_SINGLE=''",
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
        PAD_KEY: "padded value",
        QUOTED: "value",
        DOUBLE: "other value",
        EMPTY_DOUBLE: "",
        EMPTY_SINGLE: "",
        UNCLOSED: '"value',
        SHORT: '"',
        SINGLE: "'unclosed",
        SHORT_SINGLE: "'",
        MISMATCH: "\"value'",
    });
});

test("parseEnvFile_ValueEndingInQuoteWithoutLeadingQuote_IsPreserved", () => {
    // Arrange
    const text = [
        'TRAILING_DOUBLE=value"',
        "TRAILING_SINGLE=value'",
        'STARTS_DOUBLE="value',
    ].join("\n");

    // Act
    const parsed = parseEnvFile(text);

    // Assert
    assert.deepEqual(parsed, {
        TRAILING_DOUBLE: 'value"',
        TRAILING_SINGLE: "value'",
        STARTS_DOUBLE: '"value',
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
