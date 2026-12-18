import assert from "node:assert/strict";
import { test } from "node:test";

import { runMutationCli, type MutationEnvironment } from "./mutation.mts";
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
    failOn,
}: {
    failOn?: string;
} = {}): {
    environment: MutationEnvironment;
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
            testProjectDir: "/repo/tests/App.Tests",
            configPath: "/repo/tools/mutation/stryker-config.json",
            outputDir: "/repo/.mutation-testing",
            env: { PATH: "/usr/bin" },
            runner,
            stdout: { write: (chunk) => stdout.push(chunk) },
            stderr: { write: (chunk) => stderr.push(chunk) },
        },
    };
}

test("runMutationCli_Run_RestoresToolsThenRunsStrykerUnderMtp", () => {
    // Arrange
    const fake = fakeEnvironment();

    // Act
    const code = runMutationCli(fake.environment, [
        "--mutation-level",
        "Advanced",
    ]);

    // Assert
    assert.deepEqual(
        {
            code,
            commands: fake.calls.map((call) => call.args),
            strykerEnv: fake.calls[1]?.options?.env,
            strykerCwd: fake.calls[1]?.options?.cwd,
        },
        {
            code: 0,
            commands: [
                ["tool", "restore"],
                [
                    "stryker",
                    "--config-file",
                    "/repo/tools/mutation/stryker-config.json",
                    "--output",
                    "/repo/.mutation-testing",
                    "--mutation-level",
                    "Advanced",
                ],
            ],
            strykerEnv: { PATH: "/usr/bin" },
            strykerCwd: "/repo/tests/App.Tests",
        },
    );
});

test("runMutationCli_RestoreFailure_SkipsStryker", () => {
    // Arrange
    const fake = fakeEnvironment({ failOn: "dotnet tool restore" });

    // Act
    const code = runMutationCli(fake.environment);

    // Assert
    assert.deepEqual({ code, calls: fake.calls.length }, { code: 1, calls: 1 });
});

test("runMutationCli_Help_PrintsUsageWithoutRunningCommands", () => {
    // Arrange
    const fake = fakeEnvironment();

    // Act
    const code = runMutationCli(fake.environment, ["--help"]);

    // Assert
    assert.deepEqual(
        {
            code,
            calls: fake.calls.length,
            usage: fake.stdout.join("").startsWith("Usage:"),
        },
        { code: 0, calls: 0, usage: true },
    );
});
