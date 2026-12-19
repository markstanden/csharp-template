import assert from "node:assert/strict";
import { test } from "node:test";

import {
    entryArgs,
    entryPath,
    isRootUser,
    setExitCode,
    writeStderr,
    writeStdout,
} from "./process.mts";

// Why use ambient-environment here: the adapter's contract is the process streams, argv and exit code; each test saves and restores the host value.
test("writeStdout_Chunk_WritesToStandardOutput", () => {
    // Arrange
    const original = process.stdout.write;
    const chunks: string[] = [];
    process.stdout.write = ((chunk: string) => {
        chunks.push(chunk);
        return true;
    }) as typeof process.stdout.write;
    try {
        // Act
        writeStdout("out");

        // Assert
        assert.deepEqual(chunks, ["out"]);
    } finally {
        process.stdout.write = original;
    }
});

// Why use ambient-environment here: the adapter's contract is the process streams; the test captures and restores stderr.write.
test("writeStderr_Chunk_WritesToStandardError", () => {
    // Arrange
    const original = process.stderr.write;
    const chunks: string[] = [];
    process.stderr.write = ((chunk: string) => {
        chunks.push(chunk);
        return true;
    }) as typeof process.stderr.write;
    try {
        // Act
        writeStderr("err");

        // Assert
        assert.deepEqual(chunks, ["err"]);
    } finally {
        process.stderr.write = original;
    }
});

// Why use ambient-environment here: the adapter reads process.argv; the test substitutes its own argv and restores the host value.
test("entryPathAndArgs_ProcessArgv_ReturnScriptAndRemainingArguments", () => {
    // Arrange
    const original = process.argv;
    process.argv = ["node", "/repo/script.mts", "--help", "value"];
    try {
        // Act & Assert
        assert.deepEqual(
            { path: entryPath(), args: entryArgs() },
            { path: "/repo/script.mts", args: ["--help", "value"] },
        );
    } finally {
        process.argv = original;
    }
});

// Why use ambient-environment here: the adapter sets process.exitCode; the test saves and restores it.
test("setExitCode_Code_SetsProcessExitCode", () => {
    // Arrange
    const original = process.exitCode;
    try {
        // Act
        setExitCode(3);

        // Assert
        assert.equal(process.exitCode, 3);
    } finally {
        process.exitCode = original;
    }
});

test("isRootUser_CurrentProcess_ReportsRootState", () => {
    // Act
    const root = isRootUser();

    // Assert
    assert.equal(root, (process.getuid as () => number)() === 0);
});

// Why use ambient-environment here: the adapter reads process.getuid; the test temporarily removes the getter to simulate a platform without it and restores the host value.
test("isRootUser_MissingGetuid_ReturnsFalse", () => {
    // Arrange
    const runtimeProcess = process as unknown as {
        getuid?: () => number;
    };
    const original = runtimeProcess.getuid;
    delete runtimeProcess.getuid;
    try {
        // Act
        const root = isRootUser();

        // Assert
        assert.equal(root, false);
    } finally {
        if (original !== undefined) {
            runtimeProcess.getuid = original;
        }
    }
});
