const requiredMutate = [
    "scripts/core/**/*.mts",
    "scripts/adapters/**/*.mts",
    "!**/*.test.mts",
];

async function loadConfig(rawConcurrency, caseName) {
    if (rawConcurrency === undefined) {
        delete process.env.MUTATION_CONCURRENCY;
    } else {
        process.env.MUTATION_CONCURRENCY = rawConcurrency;
    }
    const loaded = await import(
        `./stryker-js.config.mjs?verify-config=${caseName}`
    );
    return loaded.default;
}

function configError(config, expectedConcurrency) {
    const missing = requiredMutate.filter(
        (pattern) => !config.mutate.includes(pattern),
    );
    if (
        config.testRunner !== "tap" ||
        missing.length > 0 ||
        config.concurrency !== expectedConcurrency
    ) {
        return (
            `mutation harness config invalid: testRunner=${config.testRunner}, ` +
            `missing=${missing.join(", ")}, concurrency=${config.concurrency}`
        );
    }
    return null;
}

for (const [rawConcurrency, expectedConcurrency, caseName] of [
    [undefined, 4, "unset"],
    ["", 4, "empty"],
    ["8", 8, "explicit"],
]) {
    const error = configError(
        await loadConfig(rawConcurrency, caseName),
        expectedConcurrency,
    );
    if (error !== null) {
        console.error(error);
        process.exit(1);
    }
}

process.env.MUTATION_CONCURRENCY = "invalid";
try {
    await loadConfig("invalid", "invalid");
    console.error(
        "mutation harness config invalid: accepted invalid concurrency",
    );
    process.exit(1);
} catch (error) {
    if (
        !(error instanceof Error) ||
        !/^MUTATION_CONCURRENCY must be a positive integer; got: /u.test(
            error.message,
        )
    ) {
        throw error;
    }
}

console.log("mutation harness config ok");
