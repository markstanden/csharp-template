import assert from "node:assert/strict";
import { test } from "node:test";

import type {
    CommandOptions,
    CommandResult,
    CommandRunner,
} from "./runner.mts";
import { runVerifyCli, type VerifyEnvironment } from "./verify.mts";

interface RecordedCall {
    readonly command: string;
    readonly args: readonly string[];
    readonly options?: CommandOptions;
}

function fakeEnvironment({
    shellcheck = "/usr/bin/shellcheck",
    failOn,
}: {
    shellcheck?: string | null;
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
        },
        {
            code: 0,
            commands: [
                "/usr/bin/shellcheck scripts/a.sh .githooks/pre-commit tools/mutation/run.sh",
                "node --test scripts/lib/*.test.mts",
                "/repo/scripts/dotnet-format.sh",
                "dotnet build App.slnx --verbosity quiet",
                "dotnet test App.slnx --no-build --verbosity minimal",
                "/repo/scripts/normalise-coverage.sh",
            ],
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

test("runVerifyCli_BuildFailure_StopsBeforeTests", () => {
    // Arrange
    const fake = fakeEnvironment({ failOn: "dotnet build" });

    // Act
    const code = runVerifyCli(fake.environment);

    // Assert
    assert.deepEqual({ code, calls: fake.calls.length }, { code: 1, calls: 4 });
});
