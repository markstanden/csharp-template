import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
    copyFileSync,
    existsSync,
    mkdirSync,
    mkdtempSync,
    rmSync,
    writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";

const MODULE_DIR = import.meta.dirname;
const DIGEST = "a".repeat(64);
const VALID_IMAGE = `ghcr.io/markstanden/mutation-harness-dotnet:0a46267771cc@sha256:${DIGEST}`;
const COVERAGE_COMMAND = "npm run test:coverage";
const STRIKER_COMMAND =
    "tools/mutation/node_modules/.bin/stryker run tools/mutation/stryker-js.config.mjs";

function baseHarness() {
    return {
        schemaVersion: 1,
        image: VALID_IMAGE,
        coverage: { command: COVERAGE_COMMAND },
        stryker: {
            cwd: ".",
            command: STRIKER_COMMAND,
            report: ".mutation-testing/report.json",
        },
        dotnet: [
            {
                name: "Core",
                testProjectDir: "tests/Core.Tests",
                configPath: "tools/mutation/stryker-core.json",
            },
            {
                name: "Adapters",
                testProjectDir: "tests/Adapters.Tests",
                configPath: "tools/mutation/stryker-adapters.json",
            },
        ],
    };
}

function baseScope() {
    return {
        mutate: [
            "scripts/core/**/*.mts",
            "scripts/adapters/**/*.mts",
            "!**/*.test.mts",
            "!scripts/adapters/property-seed.mts",
        ],
        excludedTests: {},
    };
}

function baseDefined() {
    return { coverage: { node: { command: COVERAGE_COMMAND } } };
}

function writeFixture({
    harness = baseHarness(),
    scope = baseScope(),
    defined = baseDefined(),
} = {}) {
    const root = mkdtempSync(join(tmpdir(), "mutation-config-"));
    const mutationDir = join(root, "tools", "mutation");
    mkdirSync(mutationDir, { recursive: true });
    for (const name of [
        "verify-config.mjs",
        "stryker-js.config.mjs",
        "stryker-config.mjs",
    ]) {
        const source = join(MODULE_DIR, name);
        if (existsSync(source)) {
            copyFileSync(source, join(mutationDir, name));
        }
    }
    writeFileSync(join(mutationDir, "scope.json"), JSON.stringify(scope));
    writeFileSync(
        join(mutationDir, "mutation-harness.config.json"),
        JSON.stringify(harness),
    );
    writeFileSync(join(root, ".defined.json"), JSON.stringify(defined));
    for (const target of baseHarness().dotnet) {
        mkdirSync(join(root, target.testProjectDir), { recursive: true });
        mkdirSync(dirname(join(root, target.configPath)), { recursive: true });
        writeFileSync(join(root, target.configPath), "{}");
    }
    return root;
}

function runCheck(root) {
    // Why use a real process here: verify-config is a CLI entry point; the test
    // proves its exit code and diagnostic from a non-git checkout.
    return spawnSync(process.execPath, ["tools/mutation/verify-config.mjs"], {
        cwd: root,
        encoding: "utf8",
    });
}

const CASES = [
    {
        behaviour: "accepts a valid non-git checkout",
        mutate: () => ({}),
        expected: {
            status: 0,
            stream: "stdout",
            fragment: "mutation harness config ok",
        },
    },
    {
        behaviour: "rejects an unsupported schema version",
        mutate: () => ({
            harness: { ...baseHarness(), schemaVersion: 2 },
        }),
        expected: { status: 1, stream: "stderr", fragment: "schemaVersion=2" },
    },
    {
        behaviour: "rejects a mutable latest image tag",
        mutate: () => ({
            harness: {
                ...baseHarness(),
                image: `ghcr.io/markstanden/mutation-harness-dotnet:latest@sha256:${DIGEST}`,
            },
        }),
        expected: {
            status: 1,
            stream: "stderr",
            fragment: "mutable latest tag",
        },
    },
    {
        behaviour: "rejects an image without a digest pin",
        mutate: () => ({
            harness: {
                ...baseHarness(),
                image: "ghcr.io/markstanden/mutation-harness-dotnet:0a46267771cc",
            },
        }),
        expected: {
            status: 1,
            stream: "stderr",
            fragment: "must be digest-pinned",
        },
    },
    {
        behaviour: "rejects a short digest pin",
        mutate: () => ({
            harness: {
                ...baseHarness(),
                image: `ghcr.io/markstanden/mutation-harness-dotnet:0a46267771cc@sha256:${"a".repeat(63)}`,
            },
        }),
        expected: {
            status: 1,
            stream: "stderr",
            fragment: "must be digest-pinned",
        },
    },
    {
        behaviour: "rejects a non-hex digest pin",
        mutate: () => ({
            harness: {
                ...baseHarness(),
                image: `ghcr.io/markstanden/mutation-harness-dotnet:0a46267771cc@sha256:${"g".repeat(64)}`,
            },
        }),
        expected: {
            status: 1,
            stream: "stderr",
            fragment: "must be digest-pinned",
        },
    },
    {
        behaviour: "rejects an omitted image pin",
        mutate: () => {
            const harness = baseHarness();
            delete harness.image;
            return { harness };
        },
        expected: {
            status: 1,
            stream: "stderr",
            fragment: "must be digest-pinned",
        },
    },
    {
        behaviour: "rejects wrong .NET target order",
        mutate: () => {
            const harness = baseHarness();
            harness.dotnet = [harness.dotnet[1], harness.dotnet[0]];
            return { harness };
        },
        expected: {
            status: 1,
            stream: "stderr",
            fragment: "dotnet=Adapters,Core",
        },
    },
    {
        behaviour: "rejects a wrong StrykerJS working directory",
        mutate: () => {
            const harness = baseHarness();
            harness.stryker = { ...harness.stryker, cwd: "tools/mutation" };
            return { harness };
        },
        expected: {
            status: 1,
            stream: "stderr",
            fragment: "stryker.cwd=tools/mutation",
        },
    },
    {
        behaviour: "rejects a wrong StrykerJS command",
        mutate: () => {
            const harness = baseHarness();
            harness.stryker = {
                ...harness.stryker,
                command: "npx stryker run",
            };
            return { harness };
        },
        expected: {
            status: 1,
            stream: "stderr",
            fragment: "stryker.command=npx stryker run",
        },
    },
    {
        behaviour: "rejects a report path mismatch",
        mutate: () => {
            const harness = baseHarness();
            harness.stryker = {
                ...harness.stryker,
                report: ".mutation-testing/other.json",
            };
            return { harness };
        },
        expected: { status: 1, stream: "stderr", fragment: "report=" },
    },
    {
        behaviour: "rejects coverage command drift from .defined.json",
        mutate: () => ({
            defined: { coverage: { node: { command: "npm test" } } },
        }),
        expected: { status: 1, stream: "stderr", fragment: "coverage=" },
    },
    {
        behaviour: "rejects a missing core mutate selector",
        mutate: () => ({
            scope: {
                ...baseScope(),
                mutate: baseScope().mutate.filter(
                    (pattern) => pattern !== "scripts/core/**/*.mts",
                ),
            },
        }),
        expected: {
            status: 1,
            stream: "stderr",
            fragment: "missing=scripts/core/**/*.mts",
        },
    },
    {
        behaviour: "rejects a missing adapters mutate selector",
        mutate: () => ({
            scope: {
                ...baseScope(),
                mutate: baseScope().mutate.filter(
                    (pattern) => pattern !== "scripts/adapters/**/*.mts",
                ),
            },
        }),
        expected: {
            status: 1,
            stream: "stderr",
            fragment: "missing=scripts/adapters/**/*.mts",
        },
    },
    {
        behaviour: "rejects a missing test mutate exclusion",
        mutate: () => ({
            scope: {
                ...baseScope(),
                mutate: baseScope().mutate.filter(
                    (pattern) => pattern !== "!**/*.test.mts",
                ),
            },
        }),
        expected: {
            status: 1,
            stream: "stderr",
            fragment: "missing=!**/*.test.mts",
        },
    },
    {
        behaviour: "rejects a missing property-seed mutate exclusion",
        mutate: () => ({
            scope: {
                ...baseScope(),
                mutate: baseScope().mutate.filter(
                    (pattern) =>
                        pattern !== "!scripts/adapters/property-seed.mts",
                ),
            },
        }),
        expected: {
            status: 1,
            stream: "stderr",
            fragment: "missing=!scripts/adapters/property-seed.mts",
        },
    },
    {
        behaviour: "rejects a missing .NET target config path",
        mutate: () => ({
            harness: {
                ...baseHarness(),
                dotnet: [
                    {
                        ...baseHarness().dotnet[0],
                        configPath: "tools/mutation/missing.json",
                    },
                    baseHarness().dotnet[1],
                ],
            },
        }),
        expected: {
            status: 1,
            stream: "stderr",
            fragment: "missing path configPath=",
        },
    },
    {
        behaviour: "rejects a missing .NET target test project directory",
        mutate: () => {
            const harness = baseHarness();
            harness.dotnet = [
                {
                    ...harness.dotnet[0],
                    testProjectDir: "tests/Missing.Tests",
                },
                harness.dotnet[1],
            ];
            return { harness };
        },
        expected: {
            status: 1,
            stream: "stderr",
            fragment: "missing path testProjectDir=",
        },
    },
    {
        behaviour: "rejects a non-string .NET target test project directory",
        mutate: () => ({
            harness: {
                ...baseHarness(),
                dotnet: [
                    { ...baseHarness().dotnet[0], testProjectDir: null },
                    baseHarness().dotnet[1],
                ],
            },
        }),
        expected: {
            status: 1,
            stream: "stderr",
            fragment: "missing path testProjectDir=null",
        },
    },
];

// Why not use property here: fixed config validation failure cases, not a law
for (const row of CASES) {
    test(`verify-config ${row.behaviour}`, (t) => {
        // Arrange
        const root = writeFixture(row.mutate());
        t.after(() => rmSync(root, { recursive: true, force: true }));

        // Act
        const result = runCheck(root);

        // Assert
        const stream =
            row.expected.stream === "stdout" ? result.stdout : result.stderr;
        assert.deepEqual(
            {
                status: result.status,
                matched: stream.includes(row.expected.fragment),
            },
            { status: row.expected.status, matched: true },
        );
    });
}
