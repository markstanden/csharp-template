import config from "./stryker-js.config.mjs";

const requiredMutate = [
    "scripts/core/**/*.mts",
    "scripts/adapters/**/*.mts",
    "!**/*.test.mts",
];
const missing = requiredMutate.filter(
    (pattern) => !config.mutate.includes(pattern),
);
if (config.testRunner !== "tap" || missing.length > 0) {
    console.error(
        `mutation harness config invalid: testRunner=${config.testRunner}, missing=${missing.join(", ")}`,
    );
    process.exit(1);
}
console.log("mutation harness config ok");
