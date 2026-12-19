// Audit-only StrykerJS config for the script tooling (core + adapters).
// Run from the repository root via the npm scripts in tools/mutation/package.json.
export default {
    testRunner: "tap",
    tap: {
        // Adapter tests first: an adapter import crash is caught by its direct
        // adapter test before downstream property tests fail at module load.
        testFiles: ["scripts/adapters/*.test.mts", "scripts/core/*.test.mts"],
    },
    mutate: [
        "scripts/core/**/*.mts",
        "scripts/adapters/**/*.mts",
        "!**/*.test.mts",
        "!scripts/adapters/property-seed.mts",
    ],
    coverageAnalysis: "perTest",
    reporters: ["json", "clear-text"],
    concurrency: 4,
    timeoutMS: 10000,
    timeoutFactor: 0.1,
    dryRunTimeoutMinutes: 10,
    thresholds: { high: 100, low: 0, break: 0 },
    incremental: false,
    incrementalFile: ".mutation-testing/scripts-incremental.json",
    jsonReporter: { fileName: ".mutation-testing/scripts-report.json" },
    tempDirName: ".mutation-testing/scripts-sandbox",
    ignorePatterns: [
        ".mutation-testing/**",
        "coverage/**",
        ".git/**",
        "**/node_modules/**",
    ],
};
