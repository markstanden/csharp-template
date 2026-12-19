import assert from "node:assert/strict";
import { test } from "node:test";

import type {
    CommandOptions,
    CommandResult,
    CommandRunner,
} from "./command.mts";
import {
    runDotnetFormatCli,
    SOLUTION_NAME,
    type DotnetFormatEnvironment,
} from "./dotnet-format.mts";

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
        {
            code,
            commands: fake.calls.map((call) => call.args),
            options: fake.calls.map((call) => call.options),
            stdout: fake.stdout,
        },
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
            options: Array.from({ length: 3 }, () => ({
                cwd: "/repo",
                env: { FORMAT_ANALYZER_SEVERITY: "error" },
                stream: true,
            })),
            stdout: [
                "Verifying dotnet format (whitespace + analyzers, no changes allowed)...\n",
                "Formatting whitespace...\n",
                "Formatting analyzers...\n",
                "Verifying code style via build (EditorConfig errors)...\n",
                "Format verification passed.\n",
            ],
        },
    );
});

test("runDotnetFormatCli_Help_PrintsUsageWithoutRunningCommands", () => {
    // Arrange
    const fake = fakeEnvironment();

    // Act
    const code = runDotnetFormatCli(fake.environment, ["--help"]);

    // Assert
    assert.deepEqual(
        { code, calls: fake.calls.length, usage: fake.stdout.join("") },
        {
            code: 0,
            calls: 0,
            usage:
                "Usage: ./scripts/dotnet-format.sh\n" +
                "Set FORMAT_APPLY=1 to apply formatting instead of verifying.\n",
        },
    );
});

test("SOLUTION_NAME_CanonicalTemplate_NamesTheSlnxSolution", () => {
    // Act & Assert
    assert.equal(SOLUTION_NAME, "__dotnet_template__.slnx");
});

test("runDotnetFormatCli_ShortHelp_PrintsUsageWithoutRunningCommands", () => {
    // Arrange
    const fake = fakeEnvironment();

    // Act
    const code = runDotnetFormatCli(fake.environment, ["-h"]);

    // Assert
    assert.deepEqual(
        { code, calls: fake.calls.length, usage: fake.stdout.join("") },
        {
            code: 0,
            calls: 0,
            usage:
                "Usage: ./scripts/dotnet-format.sh\n" +
                "Set FORMAT_APPLY=1 to apply formatting instead of verifying.\n",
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
        {
            code,
            commands: fake.calls.map((call) => call.args),
            stdout: fake.stdout,
        },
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
            stdout: [
                "Applying dotnet format (whitespace + analyzers)...\n",
                "Formatting whitespace...\n",
                "Formatting analyzers...\n",
                "Format applied.\n",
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

test("runDotnetFormatCli_ApplyAnalyzerFailure_ReturnsStatusWithoutAppliedMessage", () => {
    // Arrange
    const fake = fakeEnvironment({
        env: { FORMAT_APPLY: "1" },
        failOn: "dotnet format App.slnx analyzers",
    });

    // Act
    const code = runDotnetFormatCli(fake.environment);

    // Assert
    assert.deepEqual(
        { code, applied: fake.stdout.join("").includes("Format applied.") },
        { code: 1, applied: false },
    );
});

test("runDotnetFormatCli_BuildFailure_ReturnsStatus", () => {
    // Arrange
    const fake = fakeEnvironment({ failOn: "dotnet build" });

    // Act
    const code = runDotnetFormatCli(fake.environment);

    // Assert
    assert.deepEqual({ code, calls: fake.calls.length }, { code: 1, calls: 3 });
});
