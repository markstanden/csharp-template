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
    env = { PATH: "/usr/bin" },
}: {
    failOn?: string;
    env?: NodeJS.ProcessEnv;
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
            env,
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
            streams: fake.calls.map((call) => call.options?.stream),
            stdout: fake.stdout,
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
                    "--concurrency",
                    "4",
                    "--mutation-level",
                    "Advanced",
                ],
                [
                    "stryker",
                    "--config-file",
                    "/repo/tools/mutation/stryker-adapters.json",
                    "--output",
                    "/repo/.mutation-testing/adapters",
                    "--concurrency",
                    "4",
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
            streams: [true, true, true],
            stdout: [
                "Restoring local .NET tools...\n",
                "Running Core Stryker.NET mutation audit (audit-only; thresholds do not fail)...\n",
                "Running Adapters Stryker.NET mutation audit (audit-only; thresholds do not fail)...\n",
            ],
        },
    );
});

test("runMutationCli_NoArguments_PassesNoExtraStrykerArguments", () => {
    // Arrange
    const fake = fakeEnvironment();

    // Act
    const code = runMutationCli(fake.environment);

    // Assert
    assert.deepEqual(
        {
            code,
            strykerArgs: fake.calls
                .filter(
                    (call) =>
                        call.command === "dotnet" && call.args[0] === "stryker",
                )
                .map((call) => call.args),
        },
        {
            code: 0,
            strykerArgs: [
                [
                    "stryker",
                    "--config-file",
                    "/repo/tools/mutation/stryker-core.json",
                    "--output",
                    "/repo/.mutation-testing/core",
                    "--concurrency",
                    "4",
                ],
                [
                    "stryker",
                    "--config-file",
                    "/repo/tools/mutation/stryker-adapters.json",
                    "--output",
                    "/repo/.mutation-testing/adapters",
                    "--concurrency",
                    "4",
                ],
            ],
        },
    );
});

test("runMutationCli_ConcurrencySetting_ForwardsValueToEveryTarget", () => {
    // Arrange
    const fake = fakeEnvironment({
        env: { PATH: "/usr/bin", MUTATION_CONCURRENCY: "8" },
    });

    // Act
    const code = runMutationCli(fake.environment);

    // Assert
    assert.deepEqual(
        {
            code,
            concurrencyArgs: fake.calls
                .filter(
                    (call) =>
                        call.command === "dotnet" && call.args[0] === "stryker",
                )
                .map((call) => call.args.slice(-2)),
        },
        {
            code: 0,
            concurrencyArgs: [
                ["--concurrency", "8"],
                ["--concurrency", "8"],
            ],
        },
    );
});

test("runMutationCli_InvalidConcurrency_ReturnsTwoWithoutRunningCommands", () => {
    // Arrange
    const fake = fakeEnvironment({
        env: { PATH: "/usr/bin", MUTATION_CONCURRENCY: "-1" },
    });

    // Act
    const code = runMutationCli(fake.environment);

    // Assert
    assert.equal(code, 2);
    assert.equal(fake.calls.length, 0);
    assert.match(
        fake.stderr.join(""),
        /^MUTATION_CONCURRENCY must be a positive integer; got: /u,
    );
    assert.match(fake.stderr.join(""), /got: -1\n$/u);
});

test("runMutationCli_RestoreFailure_SkipsStrykerAndReportsAbort", () => {
    // Arrange
    const fake = fakeEnvironment({ failOn: "dotnet tool restore" });

    // Act
    const code = runMutationCli(fake.environment);

    // Assert
    assert.deepEqual(
        { code, calls: fake.calls.length, error: fake.stderr.join("") },
        {
            code: 1,
            calls: 1,
            error: "Mutation run aborted: dotnet tool restore failed.\n",
        },
    );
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
            usage: fake.stdout.join(""),
        },
        {
            code: 0,
            calls: 0,
            usage:
                "Usage: ./tools/mutation/run.sh [-- <stryker-options>]\n" +
                "Audit-only Stryker.NET runs; reports land under .mutation-testing/<target>/reports/.\n" +
                "MUTATION_CONCURRENCY sets Stryker workers (default 4); an invalid value exits 2.\n",
        },
    );
});

test("runMutationCli_ShortHelp_PrintsUsageWithoutRunningCommands", () => {
    // Arrange
    const fake = fakeEnvironment();

    // Act
    const code = runMutationCli(fake.environment, ["-h"]);

    // Assert
    assert.deepEqual(
        { code, calls: fake.calls.length, usage: fake.stdout.join("") },
        {
            code: 0,
            calls: 0,
            usage:
                "Usage: ./tools/mutation/run.sh [-- <stryker-options>]\n" +
                "Audit-only Stryker.NET runs; reports land under .mutation-testing/<target>/reports/.\n" +
                "MUTATION_CONCURRENCY sets Stryker workers (default 4); an invalid value exits 2.\n",
        },
    );
});
