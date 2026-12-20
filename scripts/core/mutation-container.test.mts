import assert from "node:assert/strict";
import { test } from "node:test";

import type {
    CommandOptions,
    CommandResult,
    CommandRunner,
} from "./command.mts";
import {
    DEFAULT_MUTATION_CONTAINER,
    DEFAULT_MUTATION_IMAGE,
    MUTATION_AUDIT_TMP,
    mutationContainerUsage,
    runMutationContainerCli,
    type MutationContainerEnvironment,
} from "./mutation-container.mts";

interface RecordedCall {
    readonly command: string;
    readonly args: readonly string[];
    readonly options?: CommandOptions;
}

function fakeEnvironment({
    args = [] as readonly string[],
    outcomes = {} as Record<string, Partial<CommandResult>>,
    concurrency,
}: {
    args?: readonly string[];
    outcomes?: Record<string, Partial<CommandResult>>;
    concurrency?: string;
} = {}): {
    environment: MutationContainerEnvironment;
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
        const key = [command, ...args1].join(" ");
        const outcome = Object.entries(outcomes).find(([prefix]) =>
            key.startsWith(prefix),
        )?.[1];
        return {
            status: outcome?.status ?? 0,
            stdout: outcome?.stdout ?? "",
            stderr: outcome?.stderr ?? "",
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
            image: DEFAULT_MUTATION_IMAGE,
            name: DEFAULT_MUTATION_CONTAINER,
            hostTmp: "/var/tmp/mutation-audit",
            auditTmp: MUTATION_AUDIT_TMP,
            concurrency,
            uid: 1000,
            gid: 1000,
            runner,
            mkdir: (path) => mkdirs.push(path),
            stdout: { write: (chunk) => stdout.push(chunk) },
            stderr: { write: (chunk) => stderr.push(chunk) },
        },
    };
}

test("mutationContainerUsage_NoArguments_PrintsContainerCommands", () => {
    // Act
    const usage = mutationContainerUsage();

    // Assert
    assert.match(usage, /^usage: tools\/mutation\/run-container\.sh/u);
    assert.match(usage, /--foreground, -f/u);
    assert.match(usage, /--force/u);
    assert.match(usage, /--help, -h/u);
    assert.match(
        usage,
        /MUTATION_CONCURRENCY sets Stryker workers and container caps \(default 4\)\./u,
    );
});

test("runMutationContainerCli_Help_PrintsUsageWithoutRunningPodman", () => {
    // Arrange
    const fake = fakeEnvironment({ args: ["--help"] });

    // Act
    const status = runMutationContainerCli(fake.environment);

    // Assert
    assert.deepEqual(
        { status, calls: fake.calls.length, out: fake.stdout.join("") },
        { status: 0, calls: 0, out: mutationContainerUsage() },
    );
});

test("runMutationContainerCli_ShortHelp_PrintsUsageWithoutRunningPodman", () => {
    // Arrange
    const fake = fakeEnvironment({ args: ["-h"] });

    // Act
    const status = runMutationContainerCli(fake.environment);

    // Assert
    assert.deepEqual(
        { status, calls: fake.calls.length, out: fake.stdout.join("") },
        { status: 0, calls: 0, out: mutationContainerUsage() },
    );
});

test("runMutationContainerCli_UnknownArgument_PrintsErrorAndUsage", () => {
    // Arrange
    const fake = fakeEnvironment({ args: ["--wat"] });

    // Act
    const status = runMutationContainerCli(fake.environment);

    // Assert
    assert.equal(status, 2);
    assert.equal(fake.calls.length, 0);
    assert.match(fake.stderr.join(""), /^unknown argument: --wat\n/u);
    assert.match(
        fake.stderr.join(""),
        /usage: tools\/mutation\/run-container\.sh/u,
    );
});

test("runMutationContainerCli_MissingImage_ReturnsOneWithBuildCommand", () => {
    // Arrange
    const fake = fakeEnvironment({
        outcomes: { "podman image exists": { status: 1 } },
    });

    // Act
    const status = runMutationContainerCli(fake.environment);

    // Assert
    assert.equal(status, 1);
    assert.equal(
        fake.stderr.join(""),
        "missing image csharp-template-mutation:local; build it with: podman build -t csharp-template-mutation:local tools/mutation\n",
    );
    assert.deepEqual(
        fake.calls.map((call) => call.args),
        [["image", "exists", DEFAULT_MUTATION_IMAGE]],
    );
});

test("runMutationContainerCli_RunningContainer_ReturnsOneWithoutStartingAnother", () => {
    // Arrange
    const fake = fakeEnvironment({
        outcomes: {
            "podman image exists": { status: 0 },
            "podman container exists": { status: 0 },
            "podman inspect": { status: 0, stdout: "true\n" },
        },
    });

    // Act
    const status = runMutationContainerCli(fake.environment);

    // Assert
    assert.equal(status, 1);
    assert.equal(
        fake.stderr.join(""),
        "mutation container csharp-template-mutation is already running\n",
    );
    assert.deepEqual(
        fake.calls.map((call) => call.args),
        [
            ["image", "exists", DEFAULT_MUTATION_IMAGE],
            ["container", "exists", DEFAULT_MUTATION_CONTAINER],
            [
                "inspect",
                "--format",
                "{{.State.Running}}",
                DEFAULT_MUTATION_CONTAINER,
            ],
        ],
    );
});

test("runMutationContainerCli_StaleContainer_RemovesItThenStartsDetachedRun", () => {
    // Arrange
    const fake = fakeEnvironment({
        outcomes: {
            "podman container exists": { status: 0 },
            "podman inspect": { status: 0, stdout: "false\n" },
        },
    });

    // Act
    const status = runMutationContainerCli(fake.environment);

    // Assert
    assert.equal(status, 0);
    assert.deepEqual(
        fake.calls.map((call) => call.args),
        [
            ["image", "exists", DEFAULT_MUTATION_IMAGE],
            ["container", "exists", DEFAULT_MUTATION_CONTAINER],
            [
                "inspect",
                "--format",
                "{{.State.Running}}",
                DEFAULT_MUTATION_CONTAINER,
            ],
            ["rm", DEFAULT_MUTATION_CONTAINER],
            [
                "run",
                "-d",
                "--name",
                DEFAULT_MUTATION_CONTAINER,
                "--init",
                "--userns=keep-id",
                "--user",
                "1000:1000",
                "--cpus=4",
                "--memory=4g",
                "--memory-swap=4g",
                "--pids-limit=512",
                "-v",
                "/repo:/work:rw",
                "-v",
                "/var/tmp/mutation-audit:/mutation-tmp:rw",
                "-w",
                "/work",
                "-e",
                "HOME=/tmp",
                "-e",
                "TMPDIR=/mutation-tmp",
                "-e",
                "MUTATION_CONCURRENCY=4",
                DEFAULT_MUTATION_IMAGE,
                "bash",
                "tools/mutation/run-audit.sh",
            ],
        ],
    );
    assert.deepEqual(fake.mkdirs, ["/var/tmp/mutation-audit"]);
    assert.equal(
        fake.stdout.join(""),
        "started csharp-template-mutation; follow logs: podman logs -f csharp-template-mutation\n" +
            "stop gracefully: podman stop -t 120 csharp-template-mutation\n",
    );
});

test("runMutationContainerCli_ConcurrencySetting_AppliesMatchingCapsAndForwardsSetting", () => {
    // Arrange
    const fake = fakeEnvironment({
        concurrency: "8",
        outcomes: { "podman container exists": { status: 1 } },
    });

    // Act
    const status = runMutationContainerCli(fake.environment);

    // Assert
    assert.equal(status, 0);
    const run = fake.calls.find((call) => call.args[0] === "run");
    assert.ok(run);
    assert.deepEqual(run.args, [
        "run",
        "-d",
        "--name",
        DEFAULT_MUTATION_CONTAINER,
        "--init",
        "--userns=keep-id",
        "--user",
        "1000:1000",
        "--cpus=8",
        "--memory=8g",
        "--memory-swap=8g",
        "--pids-limit=1024",
        "-v",
        "/repo:/work:rw",
        "-v",
        "/var/tmp/mutation-audit:/mutation-tmp:rw",
        "-w",
        "/work",
        "-e",
        "HOME=/tmp",
        "-e",
        "TMPDIR=/mutation-tmp",
        "-e",
        "MUTATION_CONCURRENCY=8",
        DEFAULT_MUTATION_IMAGE,
        "bash",
        "tools/mutation/run-audit.sh",
    ]);
});

test("runMutationContainerCli_InvalidConcurrency_ReturnsTwoWithoutRunningPodman", () => {
    // Arrange
    const fake = fakeEnvironment({ concurrency: "-1" });

    // Act
    const status = runMutationContainerCli(fake.environment);

    // Assert
    assert.equal(status, 2);
    assert.equal(fake.calls.length, 0);
    assert.match(
        fake.stderr.join(""),
        /^MUTATION_CONCURRENCY must be a positive integer; got: /u,
    );
    assert.match(fake.stderr.join(""), /got: -1\n$/u);
});

test("runMutationContainerCli_StaleContainerRemovalFailure_ReturnsFailure", () => {
    // Arrange
    const fake = fakeEnvironment({
        outcomes: {
            "podman container exists": { status: 0 },
            "podman inspect": { status: 0, stdout: "false\n" },
            "podman rm": { status: 5 },
        },
    });

    // Act
    const status = runMutationContainerCli(fake.environment);

    // Assert
    assert.equal(status, 5);
    assert.match(
        fake.stderr.join(""),
        /failed to remove stale mutation container/u,
    );
    assert.equal(
        fake.calls.some((call) => call.args[0] === "run"),
        false,
    );
});

test("runMutationContainerCli_ForegroundRun_AttachesWithForceAndRemovesOnExit", () => {
    // Arrange
    const fake = fakeEnvironment({
        args: ["--foreground", "--force"],
        outcomes: {
            "podman container exists": { status: 1 },
            "podman run": { status: 4 },
        },
    });

    // Act
    const status = runMutationContainerCli(fake.environment);

    // Assert
    assert.equal(status, 4);
    const run = fake.calls.find((call) => call.args[0] === "run");
    assert.ok(run);
    assert.equal(run.options?.stream, true);
    assert.equal(run.args[1], "--rm");
    assert.deepEqual(run.args.slice(-2), [
        "tools/mutation/run-audit.sh",
        "--force",
    ]);
});

test("runMutationContainerCli_DetachedRunFailure_ReturnsPodmanStatus", () => {
    // Arrange
    const fake = fakeEnvironment({
        outcomes: {
            "podman container exists": { status: 1 },
            "podman run": { status: 6 },
        },
    });

    // Act
    const status = runMutationContainerCli(fake.environment);

    // Assert
    assert.equal(status, 6);
    assert.equal(fake.stdout.length, 0);
});

test("runMutationContainerCli_ContainerDoesNotExist_StartsWithoutRemoval", () => {
    // Arrange
    const fake = fakeEnvironment({
        args: ["--force"],
        outcomes: { "podman container exists": { status: 1 } },
    });

    // Act
    const status = runMutationContainerCli(fake.environment);

    // Assert
    assert.equal(status, 0);
    assert.equal(
        fake.calls.some((call) => call.args[0] === "rm"),
        false,
    );
    const run = fake.calls.find((call) => call.args[0] === "run");
    assert.ok(run);
    assert.equal(run.args[1], "-d");
    assert.deepEqual(run.args.slice(-2), [
        "tools/mutation/run-audit.sh",
        "--force",
    ]);
});
