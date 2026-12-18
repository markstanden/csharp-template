import assert from "node:assert/strict";
import { test } from "node:test";

import {
    runDotnetFormatCli,
    type DotnetFormatEnvironment,
} from "./dotnet-format.mts";
import type {
    CommandOptions,
    CommandResult,
    CommandRunner,
} from "./runner.mts";

interface RecordedCall {
    readonly command: string;
    readonly args: readonly string[];
    readonly options?: CommandOptions;
}

function fakeEnvironment({
    env = {},
    failOn,
}: {
    env?: NodeJS.ProcessEnv;
    failOn?: string;
} = {}): {
    environment: DotnetFormatEnvironment;
    calls: RecordedCall[];
    stdout: string[];
    stderr: string[];
} {
    const calls: RecordedCall[] = [];
    const stdout: string[] = [];
    const stderr: string[] = [];
    const runner: CommandRunner = (command, args, options): CommandResult => {
        calls.push({ command, args, options });
        const line = `${command} ${args.join(" ")}`;
        return {
            status: line.startsWith(failOn ?? "\u0000") ? 1 : 0,
            stdout: "",
            stderr: "",
        };
    };
    return {
        calls,
        stdout,
        stderr,
        environment: {
            root: "/repo",
            solution: "App.slnx",
            env,
            runner,
            stdout: { write: (chunk) => stdout.push(chunk) },
            stderr: { write: (chunk) => stderr.push(chunk) },
        },
    };
}

test("runDotnetFormatCli_Verify_RunsWhitespaceAnalyzersAndBuild", () => {
    // Arrange
    const fake = fakeEnvironment({
        env: { FORMAT_ANALYZER_SEVERITY: "error" },
    });

    // Act
    const code = runDotnetFormatCli(fake.environment);

    // Assert
    assert.deepEqual(
        { code, commands: fake.calls.map((call) => call.args) },
        {
            code: 0,
            commands: [
                [
                    "format",
                    "App.slnx",
                    "whitespace",
                    "--verify-no-changes",
                    "--verbosity",
                    "normal",
                ],
                [
                    "format",
                    "App.slnx",
                    "analyzers",
                    "--verify-no-changes",
                    "--severity",
                    "error",
                    "--verbosity",
                    "normal",
                ],
                ["build", "App.slnx", "--no-restore", "--verbosity", "quiet"],
            ],
        },
    );
});

test("runDotnetFormatCli_Apply_RunsFormatWithoutVerifyFlags", () => {
    // Arrange
    const fake = fakeEnvironment({ env: { FORMAT_APPLY: "1" } });

    // Act
    const code = runDotnetFormatCli(fake.environment);

    // Assert
    assert.deepEqual(
        { code, commands: fake.calls.map((call) => call.args) },
        {
            code: 0,
            commands: [
                ["format", "App.slnx", "whitespace", "--verbosity", "normal"],
                [
                    "format",
                    "App.slnx",
                    "analyzers",
                    "--severity",
                    "warn",
                    "--verbosity",
                    "normal",
                ],
            ],
        },
    );
});

test("runDotnetFormatCli_WhitespaceFailure_StopsBeforeAnalyzers", () => {
    // Arrange
    const fake = fakeEnvironment({
        failOn: "dotnet format App.slnx whitespace",
    });

    // Act
    const code = runDotnetFormatCli(fake.environment);

    // Assert
    assert.deepEqual({ code, calls: fake.calls.length }, { code: 1, calls: 1 });
});

test("runDotnetFormatCli_AnalyzerFailure_StopsBeforeBuild", () => {
    // Arrange
    const fake = fakeEnvironment({
        failOn: "dotnet format App.slnx analyzers",
    });

    // Act
    const code = runDotnetFormatCli(fake.environment);

    // Assert
    assert.deepEqual({ code, calls: fake.calls.length }, { code: 1, calls: 2 });
});
