import assert from "node:assert/strict";
import { test } from "node:test";

// Why use ambient-environment here: the config's contract is reading MUTATION_CONCURRENCY; each case sets and restores that one variable.
async function loadConfig(
    rawConcurrency: string | undefined,
    caseName: string,
): Promise<{ readonly concurrency: number }> {
    const previous = process.env.MUTATION_CONCURRENCY;
    if (rawConcurrency === undefined) {
        delete process.env.MUTATION_CONCURRENCY;
    } else {
        process.env.MUTATION_CONCURRENCY = rawConcurrency;
    }
    try {
        const loaded = await import(
            `../../tools/mutation/stryker-js.config.mjs?case=${caseName}`
        );
        return loaded.default;
    } finally {
        if (previous === undefined) {
            delete process.env.MUTATION_CONCURRENCY;
        } else {
            process.env.MUTATION_CONCURRENCY = previous;
        }
    }
}

for (const { raw, expected, scenario } of [
    { raw: undefined, expected: 4, scenario: "UnsetUsesDefault" },
    { raw: "", expected: 4, scenario: "EmptyUsesDefault" },
    { raw: "8", expected: 8, scenario: "ExplicitValueIsForwarded" },
]) {
    test(`strykerJsConfig_${scenario}`, async () => {
        // Act
        const config = await loadConfig(raw, scenario);

        // Assert
        assert.equal(config.concurrency, expected);
    });
}

test("strykerJsConfig_InvalidConcurrency_Throws", async () => {
    // Act & Assert
    await assert.rejects(
        () => loadConfig("invalid", "InvalidConcurrency"),
        /MUTATION_CONCURRENCY must be a positive integer; got: invalid/u,
    );
});
