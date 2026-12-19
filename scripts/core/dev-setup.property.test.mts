import assert from "node:assert/strict";
import { test } from "node:test";
import fc from "fast-check";

import { PROPERTY_SEED } from "../adapters/property-seed.mts";
import { stripTemplateOnlyBlocks } from "./dev-setup.mts";

const MARKER_START = "<!-- template-placeholder-only:start -->";
const MARKER_END = "<!-- template-placeholder-only:end -->";

/** One generated text and the ordinary lines it must preserve. */
interface MarkedCase {
    /** The complete input text. */
    readonly text: string;
    /** The ordinary lines left after marked blocks are removed. */
    readonly expected: string;
}

/**
 * One documented ordinary line: blank, an ordinary XML line or short prose.
 */
const ordinaryLineArbitrary = fc.oneof(
    fc.constant(""),
    fc.constant("    <ItemGroup>keep</ItemGroup>"),
    fc.string({ maxLength: 20 }),
);

/**
 * One documented segment: an ordinary line, or a complete balanced
 * template-only block wrapped by its start and end markers.
 */
const markedSegmentArbitrary = fc.oneof(
    ordinaryLineArbitrary.map((text) => ({ text, kept: true })),
    fc.array(ordinaryLineArbitrary, { maxLength: 4 }).map((inside) => ({
        text: [MARKER_START, ...inside, MARKER_END].join("\n"),
        kept: false,
    })),
);

/**
 * The documented marked-text domain: ordinary lines interleaved with complete
 * balanced template-only blocks, paired with the ordinary lines they preserve.
 */
const markedTextArbitrary = fc
    .array(markedSegmentArbitrary, { maxLength: 6 })
    .map((segments) => ({
        text: segments.map((segment) => segment.text).join("\n"),
        expected: segments
            .filter((segment) => segment.kept)
            .map((segment) => segment.text)
            .join("\n"),
    }));

/**
 * Whether stripping the generated text removes the blocks and keeps every
 * ordinary line verbatim.
 */
function isStrippedToExpected(candidate: MarkedCase): boolean {
    return stripTemplateOnlyBlocks(candidate.text) === candidate.expected;
}

/**
 * The documented strip law: for any text of ordinary lines and balanced
 * template-only blocks, removing the blocks preserves the ordinary lines.
 */
test("stripTemplateOnlyBlocks_ForAnyMarkedText_PreservesUnmarkedLines", () => {
    // Act & Assert
    assert.doesNotThrow(() => {
        fc.assert(fc.property(markedTextArbitrary, isStrippedToExpected), {
            seed: PROPERTY_SEED,
        });
    });
});

test("markedTextArbitrary_reachesMarkersAndOrdinaryLines", () => {
    // Act
    const samples = fc.sample(markedTextArbitrary, {
        seed: PROPERTY_SEED,
        numRuns: 200,
    });

    // Assert
    assert.equal(
        samples.some((sample) => sample.text.includes(MARKER_START)),
        true,
        "a start marker is reached",
    );
    assert.equal(
        samples.some((sample) => sample.text.includes(MARKER_END)),
        true,
        "an end marker is reached",
    );
    assert.equal(
        samples.some((sample) => sample.text.trim() === ""),
        true,
        "an empty text is reached",
    );
    assert.equal(
        samples.some((sample) => sample.text !== sample.expected),
        true,
        "a removable block is reached",
    );
});

/** One row of the canary matrix: a judgement and the verdict it must return. */
interface MutationCase {
    readonly because: string;
    readonly expected: boolean;
    readonly judge: () => boolean;
}

const CANARY: MarkedCase = {
    text: `before\n${MARKER_START}\ninside\n${MARKER_END}\nafter`,
    expected: "before\nafter",
};

const MUTATIONS: MutationCase[] = [
    {
        because:
            "control: the real strip removes blocks and keeps ordinary lines",
        expected: true,
        judge: () => isStrippedToExpected(CANARY),
    },
    {
        because:
            "the unstripped text still has markers, so the equality clause must reject it",
        expected: false,
        judge: () => CANARY.text === CANARY.expected,
    },
    {
        because:
            "a stripper that drops an ordinary line must fail the equality clause",
        expected: false,
        judge: () =>
            stripTemplateOnlyBlocks(CANARY.text).replace("before\n", "") ===
            CANARY.expected,
    },
];

test("stripTemplateOnlyBlocks_WhenTheImplementationIsMutated_IsFalsified", () => {
    // Act
    const failed = MUTATIONS.filter(
        ({ expected, judge }) => judge() !== expected,
    ).map(({ because }) => because);

    // Assert
    assert.deepEqual(failed, []);
});
