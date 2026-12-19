import assert from "node:assert/strict";
import { test } from "node:test";

import type {
    CommandOptions,
    CommandResult,
    CommandRunner,
} from "./command.mts";
import { runMutationCli, type MutationEnvironment } from "./mutation.mts";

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
            targets: [
                {
                    name: "Core",
                    testProjectDir: "/repo/tests/App.Core.Tests",
                    configPath: "/repo/tools/mutation/stryker-core.json",
                    outputDir: "/repo/.mutation-testing/core",
                },
                {
                    name: "Adapters",
                    testProjectDir: "/repo/tests/App.Adapters.Tests",
                    configPath: "/repo/tools/mutation/stryker-adapters.json",
                    outputDir: "/repo/.mutation-testing/adapters",
                },
            ],
            env: { PATH: "/usr/bin" },
            runner,
            stdout: { write: (chunk) => stdout.push(chunk) },
            stderr: { write: (chunk) => stderr.push(chunk) },
        },
    };
}

test("runMutationCli_Run_RestoresToolsThenRunsEveryTargetUnderItsTestProject", () => {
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
            cwds: fake.calls.map((call) => call.options?.cwd),
            envs: fake.calls.map((call) => call.options?.env),
        },
        {
            code: 0,
            commands: [
                ["tool", "restore"],
                [
                    "stryker",
                    "--config-file",
                    "/repo/tools/mutation/stryker-core.json",
                    "--output",
                    "/repo/.mutation-testing/core",
                    "--mutation-level",
                    "Advanced",
                ],
                [
                    "stryker",
                    "--config-file",
                    "/repo/tools/mutation/stryker-adapters.json",
                    "--output",
                    "/repo/.mutation-testing/adapters",
                    "--mutation-level",
                    "Advanced",
                ],
            ],
            cwds: [
                "/repo",
                "/repo/tests/App.Core.Tests",
                "/repo/tests/App.Adapters.Tests",
            ],
            envs: [
                { PATH: "/usr/bin" },
                { PATH: "/usr/bin" },
                { PATH: "/usr/bin" },
            ],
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

test("runMutationCli_FirstTargetFailure_StopsBeforeSecondTarget", () => {
    // Arrange
    const fake = fakeEnvironment({ failOn: "dotnet stryker" });

    // Act
    const code = runMutationCli(fake.environment);

    // Assert
    assert.deepEqual({ code, calls: fake.calls.length }, { code: 1, calls: 2 });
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
