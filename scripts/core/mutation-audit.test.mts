import assert from "node:assert/strict";
import { test } from "node:test";

import type {
    CommandOptions,
    CommandResult,
    CommandRunner,
} from "./command.mts";
import {
    runMutationAuditCli,
    type MutationAuditEnvironment,
} from "./mutation-audit.mts";

interface RecordedCall {
    readonly command: string;
    readonly args: readonly string[];
    readonly options?: CommandOptions;
}

function fakeEnvironment({
    args = [] as readonly string[],
    failOn,
}: {
    args?: readonly string[];
    failOn?: string;
} = {}): {
    environment: MutationAuditEnvironment;
    calls: RecordedCall[];
    stdout: string[];
    stderr: string[];
    mkdirs: string[];
} {
    const calls: RecordedCall[] = [];
    const stdout: string[] = [];
    const stderr: string[] = [];
    const mkdirs: string[] = [];
    const runner: CommandRunner = (command, args1, options): CommandResult => {
        calls.push({ command, args: args1, options });
        const line = `${command} ${args1.join(" ")}`;
        return {
            status: failOn !== undefined && line.startsWith(failOn) ? 9 : 0,
            stdout: "",
            stderr: "",
        };
    };
    return {
        calls,
        stdout,
        stderr,
        mkdirs,
        environment: {
            root: "/repo",
            args,
            env: { PATH: "/usr/bin" },
            runner,
            mkdir: (path) => mkdirs.push(path),
            stdout: { write: (chunk) => stdout.push(chunk) },
            stderr: { write: (chunk) => stderr.push(chunk) },
        },
    };
}

test("runMutationAuditCli_Help_PrintsUsageWithoutRunningSteps", () => {
    // Arrange
    const fake = fakeEnvironment({ args: ["--help"] });

    // Act
    const status = runMutationAuditCli(fake.environment);

    // Assert
    assert.equal(status, 0);
    assert.equal(fake.calls.length, 0);
    assert.match(
        fake.stdout.join(""),
        /^usage: tools\/mutation\/run-audit\.sh/u,
    );
});

test("runMutationAuditCli_ShortHelp_PrintsUsageWithoutRunningSteps", () => {
    // Arrange
    const fake = fakeEnvironment({ args: ["-h"] });

    // Act
    const status = runMutationAuditCli(fake.environment);

    // Assert
    assert.equal(status, 0);
    assert.equal(fake.calls.length, 0);
    assert.equal(
        fake.stdout.join(""),
        "usage: tools/mutation/run-audit.sh [--force|-f] [--help|-h]\n",
    );
});

test("runMutationAuditCli_UnknownArgument_PrintsErrorAndUsage", () => {
    // Arrange
    const fake = fakeEnvironment({ args: ["--wat"] });

    // Act
    const status = runMutationAuditCli(fake.environment);

    // Assert
    assert.equal(status, 2);
    assert.equal(fake.calls.length, 0);
    assert.match(fake.stderr.join(""), /^unknown argument: --wat\n/u);
    assert.match(
        fake.stderr.join(""),
        /usage: tools\/mutation\/run-audit\.sh/u,
    );
});

test("runMutationAuditCli_DefaultRun_ExecutesCoverageDotNetScriptsSummaryBaseline", () => {
    // Arrange
    const fake = fakeEnvironment();

    // Act
    const status = runMutationAuditCli(fake.environment);

    // Assert
    assert.equal(status, 0);
    assert.deepEqual(fake.mkdirs, ["/repo/.mutation-testing"]);
    assert.deepEqual(
        fake.calls.map((call) => ({
            command: call.command,
            args: call.args,
            cwd: call.options?.cwd,
            stream: call.options?.stream,
        })),
        [
            {
                command: "npm",
                args: [
                    "--prefix",
                    "tools/mutation",
                    "run",
                    "mutation:coverage",
                ],
                cwd: "/repo",
                stream: true,
            },
            {
                command: "./tools/mutation/run.sh",
                args: [],
                cwd: "/repo",
                stream: true,
            },
            {
                command: "bash",
                args: [
                    "-o",
                    "pipefail",
                    "-c",
                    "npm --prefix tools/mutation run mutation:scripts 2>&1 | tee .mutation-testing/run.log",
                ],
                cwd: "/repo",
                stream: true,
            },
            {
                command: "npm",
                args: ["--prefix", "tools/mutation", "run", "mutation:summary"],
                cwd: "/repo",
                stream: true,
            },
            {
                command: "npm",
                args: [
                    "--prefix",
                    "tools/mutation",
                    "run",
                    "mutation:baseline",
                ],
                cwd: "/repo",
                stream: true,
            },
        ],
    );
});

test("runMutationAuditCli_ForceRun_ForwardsForceToStrykerJsOnly", () => {
    // Arrange
    const fake = fakeEnvironment({ args: ["--force"] });

    // Act
    const status = runMutationAuditCli(fake.environment);

    // Assert
    assert.equal(status, 0);
    assert.deepEqual(fake.calls[1]?.args, []);
    assert.deepEqual(fake.calls[2]?.args.slice(-1), [
        "npm --prefix tools/mutation run mutation:scripts -- --force 2>&1 | tee .mutation-testing/run.log",
    ]);
});

test("runMutationAuditCli_ShortForceFlag_ForwardsForce", () => {
    // Arrange
    const fake = fakeEnvironment({ args: ["-f"] });

    // Act
    const status = runMutationAuditCli(fake.environment);

    // Assert
    assert.equal(status, 0);
    assert.deepEqual(fake.calls[1]?.args, []);
    assert.deepEqual(fake.calls[2]?.args.slice(-1), [
        "npm --prefix tools/mutation run mutation:scripts -- --force 2>&1 | tee .mutation-testing/run.log",
    ]);
});

test("runMutationAuditCli_CoverageFailure_StopsBeforeDotNet", () => {
    // Arrange
    const fake = fakeEnvironment({
        failOn: "npm --prefix tools/mutation run mutation:coverage",
    });

    // Act
    const status = runMutationAuditCli(fake.environment);

    // Assert
    assert.deepEqual(
        { status, calls: fake.calls.length, error: fake.stderr.join("") },
        {
            status: 9,
            calls: 1,
            error: "mutation audit step failed: coverage (status 9)\n",
        },
    );
});

test("runMutationAuditCli_DotNetFailure_StopsBeforeStrykerJs", () => {
    // Arrange
    const fake = fakeEnvironment({ failOn: "./tools/mutation/run.sh" });

    // Act
    const status = runMutationAuditCli(fake.environment);

    // Assert
    assert.deepEqual(
        { status, calls: fake.calls.length, error: fake.stderr.join("") },
        {
            status: 9,
            calls: 2,
            error: "mutation audit step failed: .NET audit (status 9)\n",
        },
    );
});

test("runMutationAuditCli_StrykerJsFailure_StopsBeforeSummary", () => {
    // Arrange
    const fake = fakeEnvironment({ failOn: "bash -o pipefail" });

    // Act
    const status = runMutationAuditCli(fake.environment);

    // Assert
    assert.deepEqual(
        { status, calls: fake.calls.length, error: fake.stderr.join("") },
        {
            status: 9,
            calls: 3,
            error: "mutation audit step failed: script audit (status 9)\n",
        },
    );
});

test("runMutationAuditCli_SummaryFailure_StopsBeforeBaseline", () => {
    // Arrange
    const fake = fakeEnvironment({
        failOn: "npm --prefix tools/mutation run mutation:summary",
    });

    // Act
    const status = runMutationAuditCli(fake.environment);

    // Assert
    assert.deepEqual(
        { status, calls: fake.calls.length, error: fake.stderr.join("") },
        {
            status: 9,
            calls: 4,
            error: "mutation audit step failed: summary (status 9)\n",
        },
    );
});

test("runMutationAuditCli_BaselineFailure_ReturnsStatus", () => {
    // Arrange
    const fake = fakeEnvironment({
        failOn: "npm --prefix tools/mutation run mutation:baseline",
    });

    // Act
    const status = runMutationAuditCli(fake.environment);

    // Assert
    assert.deepEqual(
        { status, calls: fake.calls.length, error: fake.stderr.join("") },
        {
            status: 9,
            calls: 5,
            error: "mutation audit step failed: baseline (status 9)\n",
        },
    );
});
