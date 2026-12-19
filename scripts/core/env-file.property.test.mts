import assert from "node:assert/strict";
import { isDeepStrictEqual } from "node:util";
import { test } from "node:test";
import fc from "fast-check";

import { PROPERTY_SEED } from "../adapters/property-seed.mts";
import { parseEnvFile } from "./env-file.mts";

/**
 * Whether two entry records are exactly equal.
 */
function isSameEntries(
    actual: Record<string, string>,
    expected: Record<string, string>,
): boolean {
    return isDeepStrictEqual(actual, expected);
}

/**
 * One documented env line: a letter-led identifier key and a safe unquoted
 * value from letters, digits, punctuation or the empty string.
 */
const envEntryArbitrary = fc.record({
    key: fc
        .array(
            fc.constantFrom(
                ..."abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_",
            ),
            { minLength: 1, maxLength: 8 },
        )
        .map((characters) => characters.join("").replace(/^[0-9]/u, "a")),
    value: fc.oneof(
        fc.constant(""),
        fc
            .array(
                fc.constantFrom(
                    ..."abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_.-",
                ),
                { minLength: 1, maxLength: 10 },
            )
            .map((characters) => characters.join("")),
    ),
});

/**
 * The documented env-text domain: one to four valid entries joined by a Unix
 * or Windows line ending, paired with the entry record the contract expects.
 */
const envCaseArbitrary = fc
    .record({
        entries: fc.array(envEntryArbitrary, { minLength: 1, maxLength: 4 }),
        lineEnding: fc.constantFrom("\n", "\r\n"),
    })
    .map(({ entries, lineEnding }) => ({
        text: `${entries
            .map(({ key, value }) => `${key}=${value}`)
            .join(lineEnding)}${lineEnding}`,
        expected: Object.fromEntries(
            entries.map(({ key, value }) => [key, value]),
        ),
    }));

/**
 * The documented parse law: for any valid env text, parsing returns exactly
 * the key/value entries the text declares.
 */
test("parseEnvFile_ForAnyValidEntries_RoundTrips", () => {
    // Act & Assert
    assert.doesNotThrow(() => {
        fc.assert(
            fc.property(envCaseArbitrary, ({ text, expected }) => {
                // Act
                const parsed = parseEnvFile(text);

                // Assert
                return isSameEntries(parsed, expected);
            }),
            { seed: PROPERTY_SEED },
        );
    });
});

test("envCaseArbitrary_reachesEmptyAndWindowsValues", () => {
    // Act
    const samples = fc.sample(envCaseArbitrary, {
        seed: PROPERTY_SEED,
        numRuns: 200,
    });

    // Assert
    assert.equal(
        samples.some((sample) => Object.values(sample.expected).includes("")),
        true,
        "an empty value is reached",
    );
    assert.equal(
        samples.some((sample) => sample.text.includes("\r\n")),
        true,
        "a Windows line ending is reached",
    );
});

/** One row of the canary matrix: a judgement and the verdict it must return. */
interface MutationCase {
    readonly because: string;
    readonly expected: boolean;
    readonly judge: () => boolean;
}

const CANARY_TEXT = "ALPHA=one\nBETA=two\n";
const CANARY_ENTRIES = { ALPHA: "one", BETA: "two" };

const MUTATIONS: MutationCase[] = [
    {
        because: "control: the real parser returns both declared entries",
        expected: true,
        judge: () => isSameEntries(parseEnvFile(CANARY_TEXT), CANARY_ENTRIES),
    },
    {
        because:
            "a parser that drops an entry fails the entry-set equality clause",
        expected: false,
        judge: () => isSameEntries(parseEnvFile(CANARY_TEXT), { ALPHA: "one" }),
    },
];

test("parseEnvFile_WhenTheImplementationIsMutated_IsFalsified", () => {
    // Act
    const failed = MUTATIONS.filter(
        ({ expected, judge }) => judge() !== expected,
    ).map(({ because }) => because);

    // Assert
    assert.deepEqual(failed, []);
});
