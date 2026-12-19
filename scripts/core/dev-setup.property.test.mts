import assert from "node:assert/strict";
import { test } from "node:test";
import fc from "fast-check";

import { PROPERTY_SEED } from "../adapters/property-seed.mts";
import { stripTemplateOnlyBlocks } from "./dev-setup.mts";

const MARKER_START = "<!-- template-placeholder-only:start -->";
const MARKER_END = "<!-- template-placeholder-only:end -->";

/**
 * Whether the text still carries a template-only marker line.
 */
function hasTemplateMarker(text: string): boolean {
    return text.split("\n").some((rawLine) => {
        const trimmed = rawLine.replaceAll("\r", "").trim();
        return trimmed === MARKER_START || trimmed === MARKER_END;
    });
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
 * The documented marked-text domain: ordinary lines and complete balanced
 * template-only blocks, each block wrapped by its start and end markers.
 */
const markedTextArbitrary = fc
    .array(
        fc.oneof(
            ordinaryLineArbitrary,
            fc
                .array(ordinaryLineArbitrary, { maxLength: 4 })
                .map((inside) =>
                    [MARKER_START, ...inside, MARKER_END].join("\n"),
                ),
        ),
        { maxLength: 6 },
    )
    .map((segments) => segments.join("\n"));

/**
 * The documented strip law: for any text, removing template-only blocks leaves
 * no template-only marker line behind.
 */
test("stripTemplateOnlyBlocks_ForAnyMarkedText_RemovesMarkerLines", () => {
    // Act & Assert
    fc.assert(
        fc.property(markedTextArbitrary, (text) => {
            // Act
            const stripped = stripTemplateOnlyBlocks(text);

            // Assert
            return !hasTemplateMarker(stripped);
        }),
        { seed: PROPERTY_SEED },
    );
});

test("markedTextArbitrary_reachesMarkersAndOrdinaryLines", () => {
    // Act
    const samples = fc.sample(markedTextArbitrary, {
        seed: PROPERTY_SEED,
        numRuns: 200,
    });

    // Assert
    assert.equal(
        samples.some((sample) => sample.includes(MARKER_START)),
        true,
        "a start marker is reached",
    );
    assert.equal(
        samples.some((sample) => sample.includes(MARKER_END)),
        true,
        "an end marker is reached",
    );
    assert.equal(
        samples.some((sample) => sample.trim() === ""),
        true,
        "an empty text is reached",
    );
});

/** One row of the canary matrix: a judgement and the verdict it must return. */
interface MutationCase {
    readonly because: string;
    readonly expected: boolean;
    readonly judge: () => boolean;
}

const CANARY_TEXT = `before\n${MARKER_START}\ninside\n${MARKER_END}\nafter`;

const MUTATIONS: MutationCase[] = [
    {
        because: "control: the real strip removes both marker lines",
        expected: true,
        judge: () => !hasTemplateMarker(stripTemplateOnlyBlocks(CANARY_TEXT)),
    },
    {
        because:
            "the unstripped text still has markers, so the absence clause must reject it",
        expected: false,
        judge: () => !hasTemplateMarker(CANARY_TEXT),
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
