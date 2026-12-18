import assert from "node:assert/strict";
import { test } from "node:test";

import {
    runCoverageReportCli,
    type CoverageReportEnvironment,
} from "./coverage-report-cli.mts";

interface FakeEnvironment {
    readonly environment: CoverageReportEnvironment;
    readonly written: Map<string, string>;
    readonly stdout: string[];
    readonly stderr: string[];
}

function fakeEnvironment(files: Record<string, string>): FakeEnvironment {
    const written = new Map<string, string>();
    const stdout: string[] = [];
    const stderr: string[] = [];
    return {
        written,
        stdout,
        stderr,
        environment: {
            cwd: "/repo",
            readText: (path) => {
                const content = files[path];
                if (content === undefined) {
                    throw new Error("missing");
                }
                return content;
            },
            writeText: (path, content) => {
                written.set(path, content);
            },
            stdout: { write: (chunk) => stdout.push(chunk) },
            stderr: { write: (chunk) => stderr.push(chunk) },
        },
    };
}

test("runCoverageReportCli_DefaultReport_RewritesIt", () => {
    // Arrange
    const fake = fakeEnvironment({
        "/repo/TestResults/coverage.cobertura.xml":
            '<coverage><sources><source>/</source></sources><class name="A" filename="repo/src/A.cs"/></coverage>',
    });

    // Act
    const code = runCoverageReportCli(fake.environment);

    // Assert
    assert.equal(
        fake.written.get("/repo/TestResults/coverage.cobertura.xml"),
        '<coverage><sources><source>/</source></sources><class name="A" filename="src/A.cs"/></coverage>',
        `exit ${code}`,
    );
});

test("runCoverageReportCli_MissingReport_ReportsTheMissingPath", () => {
    // Arrange
    const fake = fakeEnvironment({});

    // Act
    const code = runCoverageReportCli(fake.environment);

    // Assert
    assert.equal(
        fake.stderr.join("").includes("missing report at"),
        true,
        `exit ${code}`,
    );
});

test("runCoverageReportCli_Help_PrintsUsageWithoutReading", () => {
    // Arrange
    const fake = fakeEnvironment({});

    // Act
    const code = runCoverageReportCli(fake.environment, ["--help"]);

    // Assert
    assert.equal(
        fake.stdout.join("").startsWith("Usage:"),
        true,
        `exit ${code}`,
    );
});
