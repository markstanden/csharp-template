import assert from "node:assert/strict";
import { test } from "node:test";
import fc from "fast-check";

import { PROPERTY_SEED } from "../adapters/property-seed.mts";
import { resolveSeed } from "./property-seed.mts";

/**
 * Whether an explicit override resolves to the numeric value it spells.
 */
function isOverrideSeed(seedText: string, resolved: number): boolean {
    return resolved === Number(seedText);
}

/**
 * Whether resolveSeed rejects an override outside the non-negative digits
 * grammar with the documented error.
 */
function isMalformedOverrideRejected(seedText: string): boolean {
    try {
        resolveSeed({
            env: { PROPERTY_SEED: seedText },
            random: () => 0.5,
        });
        return false;
    } catch (error) {
        return (
            error instanceof Error &&
            error.message.includes(
                "PROPERTY_SEED must be a non-negative integer",
            )
        );
    }
}

const MAX_OVERRIDE_SEED = 2_000_000_000;

/**
 * The generated override domain: zero and positive integer seed text up to
 * the sampling cap `MAX_OVERRIDE_SEED`; the contract accepts any non-negative
 * ASCII digits string.
 */
const overrideSeedArbitrary = fc
    .oneof(
        fc.constant(0),
        fc.constant(MAX_OVERRIDE_SEED),
        fc.integer({ min: 1, max: MAX_OVERRIDE_SEED - 1 }),
    )
    .map(String);

/**
 * The documented malformed override domain: the empty string, the documented
 * malformed boundary shapes, and any other string outside the non-negative
 * ASCII digits grammar.
 */
const malformedOverrideArbitrary = fc.oneof(
    fc.constant(""),
    fc.constantFrom(
        " ",
        "\r42",
        " 42",
        "-1",
        "1.5",
        "abc42",
        "42abc",
        "42 ",
        "1e5",
        "0x10",
        "3,000",
        "١٢",
        "１",
    ),
    fc
        .string({ unit: "grapheme" })
        .map((text) => (/^\d+$/u.test(text) ? `${text}x` : text)),
);

/**
 * The documented override law: a valid PROPERTY_SEED override always resolves
 * to that numeric seed, ignoring the random draw and CI state.
 */
test("resolveSeed_ForAnyOverride_ReturnsOverride", () => {
    // Act & Assert
    assert.doesNotThrow(() => {
        fc.assert(
            fc.property(overrideSeedArbitrary, (seedText) => {
                // Act
                const resolved = resolveSeed({
                    env: { PROPERTY_SEED: seedText, CI: "true" },
                    random: () => 0.5,
                });

                // Assert
                return isOverrideSeed(seedText, resolved);
            }),
            { seed: PROPERTY_SEED },
        );
    });
});

/**
 * The documented refusal law: an override outside the non-negative digits
 * grammar is rejected with the documented error.
 */
test("resolveSeed_ForAnyMalformedOverride_Throws", () => {
    // Act & Assert
    assert.doesNotThrow(() => {
        fc.assert(
            fc.property(malformedOverrideArbitrary, (seedText) => {
                // Act & Assert
                return isMalformedOverrideRejected(seedText);
            }),
            { seed: PROPERTY_SEED },
        );
    });
});

test("overrideSeedArbitrary_reachesZeroAndPositiveSeeds", () => {
    // Act
    const samples = fc.sample(overrideSeedArbitrary, {
        seed: PROPERTY_SEED,
        numRuns: 200,
    });

    // Assert
    assert.equal(samples.includes("0"), true, "the zero override is reached");
    assert.equal(
        samples.some((sample) => Number(sample) > 0),
        true,
        "a positive override is reached",
    );
    assert.equal(
        samples.includes(String(MAX_OVERRIDE_SEED)),
        true,
        "the sampling cap is reached",
    );
});

/** Whether any code point in the text sits outside ASCII. */
function hasNonAscii(text: string): boolean {
    return [...text].some((char) => (char.codePointAt(0) ?? 0) > 0x7f);
}

test("malformedOverrideArbitrary_reachesEmptyAndIllegalShapes", () => {
    // Act
    const samples = fc.sample(malformedOverrideArbitrary, {
        seed: PROPERTY_SEED,
        numRuns: 600,
    });

    // Assert
    assert.equal(samples.includes(""), true, "the empty override is reached");
    assert.equal(
        samples.includes(" "),
        true,
        "the whitespace-only override is reached",
    );
    assert.equal(
        samples.includes("-1"),
        true,
        "the negative override is reached",
    );
    assert.equal(
        samples.includes("1.5"),
        true,
        "the decimal override is reached",
    );
    assert.equal(
        samples.includes("abc42"),
        true,
        "the leading-text override is reached",
    );
    assert.equal(
        samples.includes("42abc"),
        true,
        "the trailing-text override is reached",
    );
    assert.equal(
        samples.includes("42 "),
        true,
        "the trailing-space override is reached",
    );
    assert.equal(
        samples.includes("1e5"),
        true,
        "the numeric-looking text override is reached",
    );
    assert.equal(
        samples.includes("0x10"),
        true,
        "the hexadecimal-looking override is reached",
    );
    assert.equal(
        samples.includes("١٢"),
        true,
        "the non-ASCII digit override is reached",
    );
    assert.equal(
        samples.some(hasNonAscii),
        true,
        "a non-ASCII override is reached",
    );
});

/** One row of the canary matrix: a judgement and the verdict it must return. */
interface MutationCase {
    readonly because: string;
    readonly expected: boolean;
    readonly judge: () => boolean;
}

const CANARY_OVERRIDE = "12345";

const MUTATIONS: MutationCase[] = [
    {
        because: "control: the real resolver returns the override value",
        expected: true,
        judge: () =>
            isOverrideSeed(
                CANARY_OVERRIDE,
                resolveSeed({
                    env: { PROPERTY_SEED: CANARY_OVERRIDE },
                    random: () => 0.5,
                }),
            ),
    },
    {
        because:
            "an off-by-one resolver returns a different seed, so the equality clause must reject it",
        expected: false,
        judge: () => isOverrideSeed(CANARY_OVERRIDE, 12346),
    },
    {
        because: "control: the real resolver rejects a whitespace override",
        expected: true,
        judge: () => isMalformedOverrideRejected(" "),
    },
    {
        because:
            "a valid digits-only override resolves, so the malformed-override clause must return false",
        expected: false,
        judge: () => isMalformedOverrideRejected(CANARY_OVERRIDE),
    },
];

test("resolveSeed_WhenTheImplementationIsMutated_IsFalsified", () => {
    // Act
    const failed = MUTATIONS.filter(
        ({ expected, judge }) => judge() !== expected,
    ).map(({ because }) => because);

    // Assert
    assert.deepEqual(failed, []);
});
