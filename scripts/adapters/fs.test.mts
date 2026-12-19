import assert from "node:assert/strict";
import {
    chmodSync,
    existsSync,
    mkdtempSync,
    mkdirSync,
    readFileSync,
    realpathSync,
    rmSync,
    statSync,
    symlinkSync,
    writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import {
    chmodPath,
    copyFile,
    fileExists,
    isExecutableFile,
    listDirectory,
    makeDirectory,
    readTextFile,
    readTextIfText,
    realPath,
    removePath,
    renamePath,
    writeTextFile,
} from "./fs.mts";

// Why use real-filesystem here: the adapter's contract is filesystem effects; a temporary fixture proves each operation.
test("fileExists_ExistingAndMissingPaths_ReportsPresence", () => {
    // Arrange
    const root = mkdtempSync(join(tmpdir(), "fs-adapter-"));
    try {
        writeFileSync(join(root, "present.txt"), "x");

        // Act & Assert
        assert.deepEqual(
            [
                fileExists(join(root, "present.txt")),
                fileExists(join(root, "missing.txt")),
            ],
            [true, false],
        );
    } finally {
        rmSync(root, { recursive: true, force: true });
    }
});

// Why use real-filesystem here: the adapter decodes real file bytes and detects the zero byte.
test("readTextIfText_TextAndBinaryFiles_ReturnsTextOrNull", () => {
    // Arrange
    const root = mkdtempSync(join(tmpdir(), "fs-adapter-"));
    try {
        writeFileSync(join(root, "text.txt"), "hello", "utf8");
        writeFileSync(join(root, "binary.bin"), Buffer.from([0, 1, 2]));

        // Act & Assert
        assert.deepEqual(
            [
                readTextIfText(join(root, "text.txt")),
                readTextIfText(join(root, "binary.bin")),
            ],
            ["hello", null],
        );
    } finally {
        rmSync(root, { recursive: true, force: true });
    }
});

// Why use real-filesystem here: the adapter decodes real file text; the temporary fixture proves the contents.
test("readTextFile_Utf8File_ReturnsContents", () => {
    // Arrange
    const root = mkdtempSync(join(tmpdir(), "fs-adapter-"));
    try {
        const path = join(root, "text.txt");
        writeFileSync(path, "hello", "utf8");

        // Act
        const text = readTextFile(path);

        // Assert
        assert.equal(text, "hello");
    } finally {
        rmSync(root, { recursive: true, force: true });
    }
});

// Why use real-filesystem here: the adapter writes a real file that the read operation then returns.
test("writeTextFile_Contents_CanBeReadBack", () => {
    // Arrange
    const root = mkdtempSync(join(tmpdir(), "fs-adapter-"));
    try {
        const path = join(root, "out.txt");

        // Act
        writeTextFile(path, "hello");

        // Assert
        assert.equal(readFileSync(path, "utf8"), "hello");
    } finally {
        rmSync(root, { recursive: true, force: true });
    }
});

// Why use real-filesystem here: listing a temporary directory proves the entries come from the filesystem.
test("listDirectory_FileAndSubdirectory_ReturnsEntries", () => {
    // Arrange
    const root = mkdtempSync(join(tmpdir(), "fs-adapter-"));
    try {
        writeFileSync(join(root, "a.txt"), "x");
        mkdirSync(join(root, "sub"));

        // Act
        const entries = listDirectory(root);

        // Assert
        assert.deepEqual(
            entries
                .map((entry) => [
                    entry.name,
                    entry.isDirectory(),
                    entry.isFile(),
                ])
                .sort(([left], [right]) =>
                    String(left).localeCompare(String(right)),
                ),
            [
                ["a.txt", false, true],
                ["sub", true, false],
            ],
        );
    } finally {
        rmSync(root, { recursive: true, force: true });
    }
});

// Why use real-filesystem here: directory creation is filesystem state; the temporary root proves the nested path exists.
test("makeDirectory_NestedPath_CreatesDirectory", () => {
    // Arrange
    const root = mkdtempSync(join(tmpdir(), "fs-adapter-"));
    try {
        const nested = join(root, "one", "two");

        // Act
        makeDirectory(nested);

        // Assert
        assert.equal(existsSync(nested), true);
    } finally {
        rmSync(root, { recursive: true, force: true });
    }
});

// Why use real-filesystem here: copying files is filesystem state; the temporary fixture proves the destination bytes.
test("copyFile_SourceFile_CopiesContents", () => {
    // Arrange
    const root = mkdtempSync(join(tmpdir(), "fs-adapter-"));
    try {
        const source = join(root, "source.txt");
        const destination = join(root, "destination.txt");
        writeFileSync(source, "copied");

        // Act
        copyFile(source, destination);

        // Assert
        assert.equal(readFileSync(destination, "utf8"), "copied");
    } finally {
        rmSync(root, { recursive: true, force: true });
    }
});

// Why use real-filesystem here: renaming moves a real file; the temporary fixture proves both paths.
test("renamePath_SourceFile_MovesToDestination", () => {
    // Arrange
    const root = mkdtempSync(join(tmpdir(), "fs-adapter-"));
    try {
        const source = join(root, "before.txt");
        const destination = join(root, "after.txt");
        writeFileSync(source, "moved");

        // Act
        renamePath(source, destination);

        // Assert
        assert.deepEqual(
            [existsSync(source), readFileSync(destination, "utf8")],
            [false, "moved"],
        );
    } finally {
        rmSync(root, { recursive: true, force: true });
    }
});

// Why use real-filesystem here: removing a tree is filesystem state; the temporary fixture proves the directory is gone.
test("removePath_DirectoryTree_RemovesIt", () => {
    // Arrange
    const root = mkdtempSync(join(tmpdir(), "fs-adapter-"));
    try {
        const target = join(root, "tree");
        mkdirSync(join(target, "nested"), { recursive: true });
        writeFileSync(join(target, "nested", "file.txt"), "x");

        // Act
        removePath(target);

        // Assert
        assert.equal(existsSync(target), false);
    } finally {
        rmSync(root, { recursive: true, force: true });
    }
});

// Why use real-filesystem here: removing a missing path is a filesystem edge; the adapter must not throw.
test("removePath_MissingPath_IsIgnored", () => {
    // Arrange
    const root = mkdtempSync(join(tmpdir(), "fs-adapter-"));
    try {
        const missing = join(root, "missing");

        // Act & Assert
        assert.doesNotThrow(() => removePath(missing));
    } finally {
        rmSync(root, { recursive: true, force: true });
    }
});

// Why use real-filesystem here: permission bits are filesystem metadata; the temporary fixture proves the mode change.
test("chmodPath_File_SetsRequestedExecutableBits", () => {
    // Arrange
    const root = mkdtempSync(join(tmpdir(), "fs-adapter-"));
    try {
        const path = join(root, "script.sh");
        writeFileSync(path, "#!/bin/sh\n");
        chmodSync(path, 0o600);

        // Act
        chmodPath(path, 0o755);

        // Assert
        assert.equal(statSync(path).mode & 0o111, 0o111);
    } finally {
        rmSync(root, { recursive: true, force: true });
    }
});

// Why use real-filesystem here: realpath resolves real filesystem segments; the temporary fixture proves the canonical root.
test("realPath_PathWithParentSegment_ReturnsCanonicalPath", () => {
    // Arrange
    const root = mkdtempSync(join(tmpdir(), "fs-adapter-"));
    try {
        const nested = join(root, "nested");
        mkdirSync(nested);

        // Act
        const resolved = realPath(join(nested, ".."));

        // Assert
        assert.equal(resolved, realpathSync(root));
    } finally {
        rmSync(root, { recursive: true, force: true });
    }
});

// Why use real-filesystem here: realpath resolves real symlink targets; the temporary fixture proves the canonical target path.
test("realPath_SymlinkedDirectory_ReturnsCanonicalTarget", () => {
    // Arrange
    const root = mkdtempSync(join(realpathSync(tmpdir()), "fs-adapter-"));
    try {
        const target = join(root, "target");
        const link = join(root, "link");
        mkdirSync(target);
        symlinkSync(target, link);

        // Act
        const resolved = realPath(link);

        // Assert
        assert.deepEqual(
            { resolved, sameAsLink: resolved === link },
            { resolved: target, sameAsLink: false },
        );
    } finally {
        rmSync(root, { recursive: true, force: true });
    }
});

// Why use real-filesystem here: executable detection reads real file metadata and permissions.
test("isExecutableFile_ExecutableMissingDirectoryAndPlainFile_ClassifiesEach", () => {
    // Arrange
    const root = mkdtempSync(join(tmpdir(), "fs-adapter-"));
    try {
        const plain = join(root, "plain.txt");
        writeFileSync(plain, "x");
        chmodSync(plain, 0o600);

        // Act
        const results = [
            isExecutableFile(process.execPath),
            isExecutableFile(join(root, "missing")),
            isExecutableFile(root),
            isExecutableFile(plain),
        ];

        // Assert
        assert.deepEqual(results, [true, false, false, false]);
    } finally {
        rmSync(root, { recursive: true, force: true });
    }
});
