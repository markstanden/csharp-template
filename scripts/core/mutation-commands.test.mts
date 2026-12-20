import assert from "node:assert/strict";
import { test } from "node:test";

import {
    type CoverageIo,
    type ReportIo,
    runBaseline,
    runCoverage,
    runSummary,
} from "./mutation-commands.mts";

const REPORT = JSON.stringify({
    files: {
        "scripts/core/a.mts": {
            mutants: [
                {
                    mutatorName: "ConditionalExpression",
                    replacement: "false",
                    status: "Survived",
                    location: { start: { line: 10, column: 5 } },
                },
            ],
        },
    },
});

function coverageHarness(
    config: string = JSON.stringify({
        coverage: { node: { command: "npm run test:coverage" } },
    }),
    commandStatus = 0,
    missing: readonly string[] = [],
): { io: CoverageIo; calls: string[] } {
    const calls: string[] = [];
    return {
        calls,
        io: {
            root: "/repo",
            exists: (path) => !missing.includes(path),
            readFile: (path) => {
                calls.push(`read ${path}`);
                return config;
            },
            mkdir: (path) => calls.push(`mkdir ${path}`),
            copyFile: (from, to) => calls.push(`copy ${from} ${to}`),
            runCommand: (command, cwd) => {
                calls.push(`run ${command} ${cwd}`);
                return commandStatus;
            },
            error: (line) => calls.push(`error ${line}`),
        },
    };
}

function reportHarness({
    argv = [
        "core.json",
        "adapters.json",
        "report.json",
        "lcov.info",
        "BASELINE.md",
    ] as string[],
    log = null as string | null,
    files = {} as Record<string, string>,
    missing = [] as string[],
    readErrors = [] as string[],
} = {}): {
    io: ReportIo;
    writes: Map<string, string>;
    logs: string[];
    mkdirs: string[];
    calls: string[];
} {
    const writes = new Map<string, string>();
    const logs: string[] = [];
    const mkdirs: string[] = [];
    const calls: string[] = [];
    const contents = new Map<string, string>([
        ["core.json", REPORT],
        ["adapters.json", JSON.stringify({ files: {} })],
        ["report.json", REPORT],
        ["lcov.info", "SF:scripts/core/a.mts\nDA:10,1\nend_of_record\n"],
        ...(log === null
            ? []
            : ([["run.log", log]] as readonly [string, string][])),
        ...Object.entries(files),
    ]);
    const missingSet = new Set(missing);
    const readErrorSet = new Set(readErrors);
    return {
        writes,
        logs,
        mkdirs,
        calls,
        io: {
            argv,
            readFile: (path) => {
                calls.push(`read ${String(path)}`);
                if (readErrorSet.has(path)) {
                    throw new Error(`read failed: ${String(path)}`);
                }
                const content = contents.get(path);
                if (content === undefined) {
                    throw new Error(`unexpected read: ${String(path)}`);
                }
                return content;
            },
            exists: (path) => {
                calls.push(`exists ${path}`);
                return (
                    !missingSet.has(path) &&
                    (contents.has(path) || readErrorSet.has(path))
                );
            },
            mkdir: (path) => mkdirs.push(path),
            writeFile: (path, content) => writes.set(path, content),
            log: (line) => logs.push(line),
            error: (line) => logs.push(`error ${line}`),
        },
    };
}

test("runCoverage_ValidConfig_RunsDeclaredCommandAndCopiesLcov", () => {
    // Arrange
    const { io, calls } = coverageHarness();

    // Act
    const status = runCoverage(io);

    // Assert
    assert.equal(status, 0);
    assert.deepEqual(calls, [
        "read /repo/.defined.json",
        "run npm run test:coverage /repo",
        "mkdir /repo/.mutation-testing",
        "copy /repo/coverage/lcov.info /repo/.mutation-testing/lcov.info",
    ]);
});

test("runCoverage_MissingCoverageSection_ReturnsTwoWithoutRunning", () => {
    // Arrange
    const { io, calls } = coverageHarness("{}");

    // Act
    const status = runCoverage(io);

    // Assert
    assert.equal(status, 2);
    assert.deepEqual(calls, [
        "read /repo/.defined.json",
        "error no coverage.node.command in .defined.json",
    ]);
});

test("runCoverage_MissingNodeSection_ReturnsTwoWithoutRunning", () => {
    // Arrange
    const { io, calls } = coverageHarness(JSON.stringify({ coverage: {} }));

    // Act
    const status = runCoverage(io);

    // Assert
    assert.equal(status, 2);
    assert.deepEqual(calls, [
        "read /repo/.defined.json",
        "error no coverage.node.command in .defined.json",
    ]);
});

test("runCoverage_MissingNodeCommand_ReturnsTwoWithoutRunning", () => {
    // Arrange
    const { io, calls } = coverageHarness(
        JSON.stringify({ coverage: { node: {} } }),
    );

    // Act
    const status = runCoverage(io);

    // Assert
    assert.equal(status, 2);
    assert.deepEqual(calls, [
        "read /repo/.defined.json",
        "error no coverage.node.command in .defined.json",
    ]);
});

test("runCoverage_FailedCoverageCommand_ReturnsStatusAndSkipsCopy", () => {
    // Arrange
    const { io, calls } = coverageHarness(undefined, 7);

    // Act
    const status = runCoverage(io);

    // Assert
    assert.equal(status, 7);
    assert.deepEqual(calls, [
        "read /repo/.defined.json",
        "run npm run test:coverage /repo",
        "error coverage command failed with status 7",
    ]);
});

test("runCoverage_MissingDefinedConfig_ReturnsOneWithDiagnostic", () => {
    // Arrange
    const { io, calls } = coverageHarness(undefined, 0, [
        "/repo/.defined.json",
    ]);

    // Act
    const status = runCoverage(io);

    // Assert
    assert.equal(status, 1);
    assert.deepEqual(calls, [
        "error Missing .defined.json at /repo/.defined.json",
    ]);
});

test("runCoverage_InvalidDefinedConfig_ReturnsOneWithDiagnostic", () => {
    // Arrange
    const { io, calls } = coverageHarness("{not json");

    // Act
    const status = runCoverage(io);

    // Assert
    assert.equal(status, 1);
    assert.equal(calls[0], "read /repo/.defined.json");
    assert.match(
        calls[1] ?? "",
        /^error Invalid \.defined\.json at \/repo\/\.defined\.json:/u,
    );
});

test("runCoverage_MissingLcovAfterCommand_ReturnsOneWithDiagnostic", () => {
    // Arrange
    const { io, calls } = coverageHarness(undefined, 0, [
        "/repo/coverage/lcov.info",
    ]);

    // Act
    const status = runCoverage(io);

    // Assert
    assert.equal(status, 1);
    assert.deepEqual(calls, [
        "read /repo/.defined.json",
        "run npm run test:coverage /repo",
        "error Missing coverage report /repo/coverage/lcov.info; the coverage command must write lcov.info.",
    ]);
});

test("runSummary_ValidArguments_WritesSummaryAndSurvivorLedger", () => {
    // Arrange
    const { io, writes, logs, mkdirs } = reportHarness({
        argv: ["report.json", "lcov.info", "summary", "run.log"],
        log: "Ran 1 test (net 10945 ms, overhead 1 ms).\n",
    });

    // Act
    const status = runSummary(io);

    // Assert
    assert.equal(status, 0);
    assert.deepEqual(mkdirs, ["summary"]);
    assert.match(
        writes.get("summary/module-summary.md") ?? "",
        /scripts\/core\/a\.mts/u,
    );
    assert.match(
        writes.get("summary/survivors.csv") ?? "",
        /^file,line,column,status,mutator,replacement\nscripts\/core\/a\.mts,10,5,Survived,ConditionalExpression,"false"\n$/u,
    );
    assert.match(logs.join("\n"), /dryRunNetMs=10945/u);
});

test("runSummary_NoRunLog_OmitsDryRunNetTime", () => {
    // Arrange
    const { io, logs, calls } = reportHarness({
        argv: ["report.json", "lcov.info", "summary", "run.log"],
        log: null,
    });

    // Act
    const status = runSummary(io);

    // Assert
    assert.equal(status, 0);
    assert.equal(
        logs.some((line) => line.startsWith("dryRunNetMs=")),
        false,
    );
    assert.equal(calls.includes("exists run.log"), true);
    assert.equal(calls.includes("read run.log"), false);
});

test("runSummary_NoRunLogArgument_OmitsDryRunNetTime", () => {
    // Arrange
    const { io, logs, calls } = reportHarness({
        argv: ["report.json", "lcov.info", "summary"],
    });

    // Act
    const status = runSummary(io);

    // Assert
    assert.equal(status, 0);
    assert.equal(
        logs.some((line) => line.startsWith("dryRunNetMs=")),
        false,
    );
    assert.equal(
        calls.some((call) => call.includes("run.log")),
        false,
    );
});

test("runBaseline_NoRunLogArgument_OmitsDryRunNetTime", () => {
    // Arrange
    const { io, writes, calls } = reportHarness({
        argv: [
            "core.json",
            "adapters.json",
            "report.json",
            "lcov.info",
            "BASELINE.md",
        ],
    });

    // Act
    const status = runBaseline(io);

    // Assert
    assert.equal(status, 0);
    assert.doesNotMatch(
        writes.get("BASELINE.md") ?? "",
        /\*\*Dry-run net:\*\*/u,
    );
    assert.equal(
        calls.some((call) => call.includes("run.log")),
        false,
    );
});

test("runSummary_MissingReportFile_ReturnsOneWithDiagnostic", () => {
    // Arrange
    const { io, writes, logs } = reportHarness({
        argv: ["report.json", "lcov.info", "summary"],
        missing: ["report.json"],
    });

    // Act
    const status = runSummary(io);

    // Assert
    assert.equal(status, 1);
    assert.equal(writes.size, 0);
    assert.deepEqual(logs, [
        "error Missing mutation report report.json; run the mutation audits first.",
    ]);
});

test("runSummary_InvalidReportJson_ReturnsOneWithDiagnostic", () => {
    // Arrange
    const { io, writes, logs } = reportHarness({
        argv: ["report.json", "lcov.info", "summary"],
        files: { "report.json": "{not json" },
    });

    // Act
    const status = runSummary(io);

    // Assert
    assert.equal(status, 1);
    assert.equal(writes.size, 0);
    assert.match(
        logs.join("\n"),
        /^error Invalid mutation report report\.json:/u,
    );
});

test("runSummary_UnreadableReport_ReturnsOneWithDiagnostic", () => {
    // Arrange
    const { io, writes, logs } = reportHarness({
        argv: ["report.json", "lcov.info", "summary"],
        readErrors: ["report.json"],
    });

    // Act
    const status = runSummary(io);

    // Assert
    assert.equal(status, 1);
    assert.equal(writes.size, 0);
    assert.deepEqual(logs, [
        "error Failed to read report.json: Error: read failed: report.json",
    ]);
});

test("runSummary_MissingLcovFile_ReturnsOneWithDiagnostic", () => {
    // Arrange
    const { io, writes, logs } = reportHarness({
        argv: ["report.json", "lcov.info", "summary"],
        missing: ["lcov.info"],
    });

    // Act
    const status = runSummary(io);

    // Assert
    assert.equal(status, 1);
    assert.equal(writes.size, 0);
    assert.deepEqual(logs, [
        "error Missing coverage report lcov.info; run mutation:coverage first.",
    ]);
});

test("runSummary_MissingReportArgument_PrintsUsageAndWritesNothing", () => {
    // Arrange
    const { io, writes, logs } = reportHarness({ argv: [] });

    // Act
    const status = runSummary(io);

    // Assert
    assert.equal(status, 2);
    assert.equal(writes.size, 0);
    assert.match(logs.join("\n"), /^error usage: node mutation-summary\.mts/u);
});

test("runSummary_MissingLcovArgument_PrintsUsageAndWritesNothing", () => {
    // Arrange
    const { io, writes, logs } = reportHarness({ argv: ["report.json"] });

    // Act
    const status = runSummary(io);

    // Assert
    assert.equal(status, 2);
    assert.equal(writes.size, 0);
    assert.match(logs.join("\n"), /^error usage: node mutation-summary\.mts/u);
});

test("runSummary_MissingOutDirArgument_PrintsUsageAndWritesNothing", () => {
    // Arrange
    const { io, writes, logs } = reportHarness({
        argv: ["report.json", "lcov.info"],
    });

    // Act
    const status = runSummary(io);

    // Assert
    assert.equal(status, 2);
    assert.equal(writes.size, 0);
    assert.match(logs.join("\n"), /^error usage: node mutation-summary\.mts/u);
});

test("runBaseline_ValidArguments_WritesRichBaselineAndReportsPath", () => {
    // Arrange
    const { io, writes, logs } = reportHarness({
        argv: [
            "core.json",
            "adapters.json",
            "report.json",
            "lcov.info",
            "BASELINE.md",
            "run.log",
        ],
        log: "Ran 1 test (net 8666 ms, overhead 1 ms).\n",
    });

    // Act
    const status = runBaseline(io);

    // Assert
    assert.equal(status, 0);
    assert.match(
        writes.get("BASELINE.md") ?? "",
        /^# Mutation audit baseline\n/u,
    );
    assert.match(
        writes.get("BASELINE.md") ?? "",
        /- \*\*Dry-run net:\*\* 8666 ms/u,
    );
    assert.match(writes.get("BASELINE.md") ?? "", /- \*\*Scores:\*\*/u);
    assert.deepEqual(logs, ["wrote BASELINE.md"]);
});

test("runBaseline_MissingRunLog_OmitsDryRunNetTime", () => {
    // Arrange
    const { io, writes } = reportHarness({
        argv: [
            "core.json",
            "adapters.json",
            "report.json",
            "lcov.info",
            "BASELINE.md",
            "run.log",
        ],
        log: null,
    });

    // Act
    const status = runBaseline(io);

    // Assert
    assert.equal(status, 0);
    assert.doesNotMatch(
        writes.get("BASELINE.md") ?? "",
        /\*\*Dry-run net:\*\*/u,
    );
});

for (const reportFile of ["core.json", "adapters.json", "report.json"]) {
    test(`runBaseline_MissingReportFile_${reportFile}_ReturnsOneWithDiagnostic`, () => {
        // Arrange
        const { io, writes, logs } = reportHarness({
            argv: [
                "core.json",
                "adapters.json",
                "report.json",
                "lcov.info",
                "BASELINE.md",
            ],
            missing: [reportFile],
        });

        // Act
        const status = runBaseline(io);

        // Assert
        assert.deepEqual(
            { status, writes: writes.size, logs },
            {
                status: 1,
                writes: 0,
                logs: [
                    `error Missing mutation report ${reportFile}; run the mutation audits first.`,
                ],
            },
        );
    });
}

test("runBaseline_InvalidReportJson_ReturnsOneWithDiagnostic", () => {
    // Arrange
    const { io, writes, logs } = reportHarness({
        argv: [
            "core.json",
            "adapters.json",
            "report.json",
            "lcov.info",
            "BASELINE.md",
        ],
        files: { "core.json": "{not json" },
    });

    // Act
    const status = runBaseline(io);

    // Assert
    assert.equal(status, 1);
    assert.equal(writes.size, 0);
    assert.match(
        logs.join("\n"),
        /^error Invalid mutation report core\.json:/u,
    );
});

test("runBaseline_MissingLcovFile_ReturnsOneWithDiagnostic", () => {
    // Arrange
    const { io, writes, logs } = reportHarness({
        argv: [
            "core.json",
            "adapters.json",
            "report.json",
            "lcov.info",
            "BASELINE.md",
        ],
        missing: ["lcov.info"],
    });

    // Act
    const status = runBaseline(io);

    // Assert
    assert.equal(status, 1);
    assert.equal(writes.size, 0);
    assert.deepEqual(logs, [
        "error Missing coverage report lcov.info; run mutation:coverage first.",
    ]);
});

test("runBaseline_MissingCoreReportArgument_PrintsUsageAndWritesNothing", () => {
    // Arrange
    const { io, writes, logs } = reportHarness({ argv: [] });

    // Act
    const status = runBaseline(io);

    // Assert
    assert.equal(status, 2);
    assert.equal(writes.size, 0);
    assert.match(logs.join("\n"), /^error usage: node mutation-report\.mts/u);
});

test("runBaseline_MissingAdaptersReportArgument_PrintsUsageAndWritesNothing", () => {
    // Arrange
    const { io, writes, logs } = reportHarness({ argv: ["core.json"] });

    // Act
    const status = runBaseline(io);

    // Assert
    assert.equal(status, 2);
    assert.equal(writes.size, 0);
    assert.match(logs.join("\n"), /^error usage: node mutation-report\.mts/u);
});

test("runBaseline_MissingScriptsReportArgument_PrintsUsageAndWritesNothing", () => {
    // Arrange
    const { io, writes, logs } = reportHarness({
        argv: ["core.json", "adapters.json"],
    });

    // Act
    const status = runBaseline(io);

    // Assert
    assert.equal(status, 2);
    assert.equal(writes.size, 0);
    assert.match(logs.join("\n"), /^error usage: node mutation-report\.mts/u);
});

test("runBaseline_MissingLcovArgument_PrintsUsageAndWritesNothing", () => {
    // Arrange
    const { io, writes, logs } = reportHarness({
        argv: ["core.json", "adapters.json", "report.json"],
    });

    // Act
    const status = runBaseline(io);

    // Assert
    assert.equal(status, 2);
    assert.equal(writes.size, 0);
    assert.match(logs.join("\n"), /^error usage: node mutation-report\.mts/u);
});

test("runBaseline_MissingOutputArgument_PrintsUsageAndWritesNothing", () => {
    // Arrange
    const { io, writes, logs } = reportHarness({
        argv: ["core.json", "adapters.json", "report.json", "lcov.info"],
    });

    // Act
    const status = runBaseline(io);

    // Assert
    assert.equal(status, 2);
    assert.equal(writes.size, 0);
    assert.match(logs.join("\n"), /^error usage: node mutation-report\.mts/u);
});
