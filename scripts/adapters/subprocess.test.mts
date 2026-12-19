import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";

import { createCommandRunner } from "./subprocess.mts";

// Why use process-spawn here: createCommandRunner's contract is executing a real child process; the test uses the current Node binary with no shell.
test("createCommandRunner_SuccessfulCommand_CapturesOutput", () => {
    // Arrange
    const runner = createCommandRunner();

    // Act
    const result = runner(process.execPath, [
        "-e",
        "process.stdout.write('ok')",
    ]);

    // Assert
    assert.deepEqual(
        {
            status: result.status,
            stdout: result.stdout,
            stderr: result.stderr,
        },
        { status: 0, stdout: "ok", stderr: "" },
    );
});

// Why use process-spawn here: createCommandRunner's failure status comes from a real child exit; the test uses the current Node binary with no shell.
test("createCommandRunner_FailingCommand_ReturnsExitStatus", () => {
    // Arrange
    const runner = createCommandRunner();

    // Act
    const result = runner(process.execPath, ["-e", "process.exit(3)"]);

    // Assert
    assert.equal(result.status, 3);
});

// Why use process-spawn here: createCommandRunner's missing-binary path is an operating-system spawn error; the command name is deliberately absent.
test("createCommandRunner_MissingCommand_ReportsFailure", () => {
    // Arrange
    const runner = createCommandRunner();

    // Act
    const result = runner("defined-runner-command-that-does-not-exist", []);

    // Assert
    assert.equal(
        result.status === 1 && result.stderr.length > 0,
        true,
        result.stderr,
    );
});

// Why use process-spawn here: createCommandRunner captures child stderr; the test uses the current Node binary with no shell.
test("createCommandRunner_StderrOutput_CapturesStderr", () => {
    // Arrange
    const runner = createCommandRunner();

    // Act
    const result = runner(process.execPath, [
        "-e",
        "process.stderr.write('warn')",
    ]);

    // Assert
    assert.deepEqual(
        { status: result.status, stdout: result.stdout, stderr: result.stderr },
        { status: 0, stdout: "", stderr: "warn" },
    );
});

// Why use process-spawn here: the streamed path inherits stdio so the captured output is empty; the child exits without printing.
test("createCommandRunner_StreamedCommand_ReturnsExitStatusWithoutCapturedOutput", () => {
    // Arrange
    const runner = createCommandRunner();

    // Act
    const result = runner(process.execPath, ["-e", "process.exit(0)"], {
        stream: true,
    });

    // Assert
    assert.deepEqual(
        { status: result.status, stdout: result.stdout, stderr: result.stderr },
        { status: 0, stdout: "", stderr: "" },
    );
});

// Why use process-spawn here: the streamed path must inherit both stdio streams; an outer Node helper captures the inherited bytes.
test("createCommandRunner_StreamedCommand_InheritsStdioWithoutCapturing", () => {
    // Arrange
    const adapterUrl = new URL("./subprocess.mts", import.meta.url).href;
    const helper = [
        `import { createCommandRunner } from ${JSON.stringify(adapterUrl)};`,
        "const result = createCommandRunner()(",
        "    process.execPath,",
        "    [\"-e\", \"process.stdout.write('out');process.stderr.write('err')\"],",
        "    { stream: true },",
        ");",
        "process.stdout.write(JSON.stringify({",
        "    status: result.status,",
        "    stdout: result.stdout,",
        "    stderr: result.stderr,",
        "}));",
    ].join("\n");

    // Act
    const outer = spawnSync(
        process.execPath,
        ["--input-type=module", "--eval", helper],
        { encoding: "utf8" },
    );

    // Assert
    assert.deepEqual(
        {
            status: outer.status,
            stdout: outer.stdout,
            stderr: outer.stderr,
        },
        {
            status: 0,
            stdout: 'out{"status":0,"stdout":"","stderr":""}',
            stderr: "err",
        },
    );
});
