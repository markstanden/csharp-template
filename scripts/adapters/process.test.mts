import assert from "node:assert/strict";
import { test } from "node:test";

import {
    currentGroupId,
    currentUserId,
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

function withStubbedGetuid<T>(
    stub: (() => number) | undefined,
    action: () => T,
): T {
    const runtimeProcess = process as unknown as {
        getuid?: () => number;
    };
    const original = runtimeProcess.getuid;
    if (stub === undefined) {
        delete runtimeProcess.getuid;
    } else {
        runtimeProcess.getuid = stub;
    }
    try {
        return action();
    } finally {
        if (original === undefined) {
            delete runtimeProcess.getuid;
        } else {
            runtimeProcess.getuid = original;
        }
    }
}

// Why use ambient-environment here: the adapter reads process.getuid; the tests substitute the root and non-root ids and restore the host getter.
test("isRootUser_ZeroUid_ReturnsTrue", () => {
    // Act
    const root = withStubbedGetuid(() => 0, isRootUser);

    // Assert
    assert.equal(root, true);
});

// Why use ambient-environment here: the adapter reads process.getuid; the test substitutes a non-zero id and restores the host getter.
test("isRootUser_NonZeroUid_ReturnsFalse", () => {
    // Act
    const root = withStubbedGetuid(() => 1234, isRootUser);

    // Assert
    assert.equal(root, false);
});

// Why use ambient-environment here: the adapter reads process.getuid; the test removes the getter to simulate a platform without it and restores the host value.
test("isRootUser_MissingGetuid_ReturnsFalse", () => {
    // Act
    const root = withStubbedGetuid(undefined, isRootUser);

    // Assert
    assert.equal(root, false);
});

function withStubbedId<T>(
    name: "getuid" | "getgid",
    stub: (() => number) | undefined,
    action: () => T,
): T {
    const runtimeProcess = process as unknown as {
        getuid?: () => number;
        getgid?: () => number;
    };
    const original = runtimeProcess[name];
    if (stub === undefined) {
        delete runtimeProcess[name];
    } else {
        runtimeProcess[name] = stub;
    }
    try {
        return action();
    } finally {
        if (original === undefined) {
            delete runtimeProcess[name];
        } else {
            runtimeProcess[name] = original;
        }
    }
}

// Why use ambient-environment here: the adapter reads process.getuid; the test substitutes an id and restores the host getter.
test("currentUserId_AvailableGetter_ReturnsUserId", () => {
    // Act
    const uid = withStubbedId("getuid", () => 4321, currentUserId);

    // Assert
    assert.equal(uid, 4321);
});

// Why use ambient-environment here: the adapter reads process.getuid; the test removes the getter to simulate a platform without it and restores the host value.
test("currentUserId_MissingGetter_ReturnsMinusOne", () => {
    // Act
    const uid = withStubbedId("getuid", undefined, currentUserId);

    // Assert
    assert.equal(uid, -1);
});

// Why use ambient-environment here: the adapter reads process.getgid; the test substitutes an id and restores the host getter.
test("currentGroupId_AvailableGetter_ReturnsGroupId", () => {
    // Act
    const gid = withStubbedId("getgid", () => 8765, currentGroupId);

    // Assert
    assert.equal(gid, 8765);
});

// Why use ambient-environment here: the adapter reads process.getgid; the test removes the getter to simulate a platform without it and restores the host value.
test("currentGroupId_MissingGetter_ReturnsMinusOne", () => {
    // Act
    const gid = withStubbedId("getgid", undefined, currentGroupId);

    // Assert
    assert.equal(gid, -1);
});
