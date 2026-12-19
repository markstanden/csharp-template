import assert from "node:assert/strict";
import { test } from "node:test";

import type {
    CommandOptions,
    CommandResult,
    CommandRunner,
} from "./command.mts";
import {
    runVerifyCli,
    shellFilesFor,
    type VerifyEnvironment,
} from "./verify.mts";

interface RecordedCall {
    readonly command: string;
    readonly args: readonly string[];
    readonly options?: CommandOptions;
}

function fakeEnvironment({
    shellcheck = "/usr/bin/shellcheck",
    tsc = "/repo/node_modules/.bin/tsc",
    failOn,
}: {
    shellcheck?: string | null;
    tsc?: string | null;
    failOn?: string;
} = {}): {
    environment: VerifyEnvironment;
    calls: RecordedCall[];
    stdout: string[];
    stderr: string[];
} {
    const calls: RecordedCall[] = [];
    const stdout: string[] = [];
    const stderr: string[] = [];
    const runner: CommandRunner = (command, args, options): CommandResult => {
        calls.push({ command, args, options });
        const line = `${command} ${args.join(" ")}`.trim();
        return {
            status: failOn !== undefined && line.startsWith(failOn) ? 1 : 0,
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
            env: {},
            runner,
            shellFiles: [
                "scripts/a.sh",
                ".githooks/pre-commit",
                "tools/mutation/run.sh",
            ],
            shellcheck,
            tsc,
            stdout: { write: (chunk) => stdout.push(chunk) },
            stderr: { write: (chunk) => stderr.push(chunk) },
        },
    };
}

test("runVerifyCli_FullRun_RunsEveryStepInOrder", () => {
    // Arrange
    const fake = fakeEnvironment();

    // Act
    const code = runVerifyCli(fake.environment);

    // Assert
    assert.deepEqual(
        {
            code,
            commands: fake.calls.map((call) =>
                `${call.command} ${call.args.join(" ")}`.trim(),
            ),
            options: fake.calls.map((call) => call.options),
            stdout: fake.stdout,
        },
        {
            code: 0,
            commands: [
                "/usr/bin/shellcheck scripts/a.sh .githooks/pre-commit tools/mutation/run.sh",
                "node --test scripts/core/*.test.mts scripts/adapters/*.test.mts",
                "/repo/node_modules/.bin/tsc --noEmit",
                "/repo/scripts/dotnet-format.sh",
                "dotnet build App.slnx --verbosity quiet",
                "dotnet test --solution App.slnx --no-build --verbosity minimal",
            ],
            options: Array.from({ length: 6 }, () => ({
                cwd: "/repo",
                env: {},
                stream: true,
            })),
            stdout: [
                "Running shellcheck...\n",
                "Running script tests...\n",
                "All verification checks passed.\n",
            ],
        },
    );
});

test("runVerifyCli_Help_PrintsUsageWithoutRunningCommands", () => {
    // Arrange
    const fake = fakeEnvironment();

    // Act
    const code = runVerifyCli(fake.environment, ["--help"]);

    // Assert
    assert.deepEqual(
        { code, calls: fake.calls.length, usage: fake.stdout.join("") },
        {
            code: 0,
            calls: 0,
            usage: "Usage: ./scripts/verify.sh\n",
        },
    );
});

test("runVerifyCli_ShortHelp_PrintsUsageWithoutRunningCommands", () => {
    // Arrange
    const fake = fakeEnvironment();

    // Act
    const code = runVerifyCli(fake.environment, ["-h"]);

    // Assert
    assert.deepEqual(
        { code, calls: fake.calls.length, usage: fake.stdout.join("") },
        {
            code: 0,
            calls: 0,
            usage: "Usage: ./scripts/verify.sh\n",
        },
    );
});

test("runVerifyCli_MissingShellcheck_FailsBeforeAnyCommand", () => {
    // Arrange
    const fake = fakeEnvironment({ shellcheck: null });

    // Act
    const code = runVerifyCli(fake.environment);

    // Assert
    assert.deepEqual(
        { code, calls: fake.calls.length, error: fake.stderr.join("") },
        {
            code: 1,
            calls: 0,
            error: "shellcheck is required but not installed.\n",
        },
    );
});

test("runVerifyCli_MissingTypeScript_FailsBeforeAnyCommand", () => {
    // Arrange
    const fake = fakeEnvironment({ tsc: null });

    // Act
    const code = runVerifyCli(fake.environment);

    // Assert
    assert.deepEqual(
        { code, calls: fake.calls.length, error: fake.stderr.join("") },
        {
            code: 1,
            calls: 0,
            error: "TypeScript is required; run npm ci.\n",
        },
    );
});

test("runVerifyCli_BuildFailure_StopsBeforeTests", () => {
    // Arrange
    const fake = fakeEnvironment({ failOn: "dotnet build" });

    // Act
    const code = runVerifyCli(fake.environment);

    // Assert
    assert.deepEqual({ code, calls: fake.calls.length }, { code: 1, calls: 5 });
});

test("shellFilesFor_ScriptNamesAndRunnerFlag_ReturnsTrackedShellList", () => {
    // Arrange
    const scriptNames = ["verify.sh", "clean.sh", "clean.mts", "dev-setup.sh"];

    // Act
    const [withRunner, withoutRunner] = [
        { scriptNames, mutationRunnerExists: true },
        { scriptNames: [], mutationRunnerExists: false },
    ].map((options) => shellFilesFor(options));

    // Assert
    assert.deepEqual(
        { withRunner, withoutRunner },
        {
            withRunner: [
                "scripts/clean.sh",
                "scripts/dev-setup.sh",
                "scripts/verify.sh",
                ".githooks/pre-commit",
                "tools/mutation/run.sh",
            ],
            withoutRunner: [".githooks/pre-commit"],
        },
    );
});
