import assert from "node:assert/strict";
import { test } from "node:test";

import {
    runCleanCli,
    selectCleanTargets,
    type CleanEnvironment,
} from "./clean.mts";
import type { TreeEntry } from "./tree.mts";

function environment(
    entries: readonly TreeEntry[],
    hasGitignore = true,
): {
    env: CleanEnvironment;
    removed: string[];
    stdout: string[];
    stderr: string[];
} {
    const removed: string[] = [];
    const stdout: string[] = [];
    const stderr: string[] = [];
    return {
        removed,
        stdout,
        stderr,
        env: {
            root: "/repo",
            entries,
            hasGitignore,
            remove: (path) => removed.push(path),
            stdout: { write: (chunk) => stdout.push(chunk) },
            stderr: { write: (chunk) => stderr.push(chunk) },
        },
    };
}

test("selectCleanTargets_ArtifactDirsAndFiles_AreSelectedAndPruned", () => {
    // Arrange
    const entries: TreeEntry[] = [
        { path: "src", kind: "directory" },
        { path: "src/App/bin", kind: "directory" },
        { path: "src/App/bin/Debug/app.dll", kind: "file" },
        { path: "TestResults", kind: "directory" },
        { path: "TestResults/coverage.cobertura.xml", kind: "file" },
        { path: "TestResult", kind: "directory" },
        { path: "CodeCoverage", kind: "directory" },
        { path: ".mutation-testing", kind: "directory" },
        {
            path: ".mutation-testing/scripts-report.json",
            kind: "file",
        },
        { path: "coverage", kind: "directory" },
        { path: "coverage/lcov.info", kind: "file" },
        { path: "src/App/.msCoverageSourceRootsMapping", kind: "file" },
        { path: "notes.tmp", kind: "file" },
        { path: "TestResult.xml", kind: "file" },
        { path: "nunit-results.xml", kind: "file" },
        { path: "keep.cs", kind: "file" },
    ];

    // Act
    const targets = selectCleanTargets(entries);

    // Assert
    assert.deepEqual(targets, [
        ".mutation-testing",
        "CodeCoverage",
        "coverage",
        "notes.tmp",
        "nunit-results.xml",
        "src/App/bin",
        "TestResult",
        "TestResult.xml",
        "TestResults",
    ]);
});

test("selectCleanTargets_FileDirectoryName_IgnoresNonArtifactDirectory", () => {
    // Arrange
    const entries: TreeEntry[] = [
        { path: "bin", kind: "file" },
        { path: "obj", kind: "directory" },
    ];

    // Act
    const targets = selectCleanTargets(entries);

    // Assert
    assert.deepEqual(targets, ["obj"]);
});

test("selectCleanTargets_ArtifactNamedDirectories_AreNotTreatedAsArtifactFiles", () => {
    // Arrange
    const entries: TreeEntry[] = [
        { path: "notes.tmp", kind: "directory" },
        { path: "TestResult.xml", kind: "directory" },
    ];

    // Act
    const targets = selectCleanTargets(entries);

    // Assert
    assert.deepEqual(targets, []);
});

test("selectCleanTargets_NunitXml_RequiresAnchoredFileName", () => {
    // Arrange
    const entries: TreeEntry[] = [
        { path: "prefix-nunit-results.xml", kind: "file" },
        { path: "nunit-results.xml.keep", kind: "file" },
        { path: "nunit-results.xml", kind: "file" },
    ];

    // Act
    const targets = selectCleanTargets(entries);

    // Assert
    assert.deepEqual(targets, ["nunit-results.xml"]);
});

test("selectCleanTargets_NestedArtifactChain_PrunesEveryDescendant", () => {
    // Arrange
    const entries: TreeEntry[] = [
        { path: "pkg/bin", kind: "directory" },
        { path: "pkg/bin/obj", kind: "directory" },
        { path: "pkg/bin/obj/TestResult", kind: "directory" },
    ];

    // Act
    const targets = selectCleanTargets(entries);

    // Assert
    assert.deepEqual(targets, ["pkg/bin"]);
});

test("runCleanCli_Help_PrintsUsageWithoutRemoving", () => {
    // Arrange
    const fake = environment([{ path: "bin", kind: "directory" }]);

    // Act
    const code = runCleanCli(fake.env, ["--help"]);

    // Assert
    assert.deepEqual(
        { code, removed: fake.removed, usage: fake.stdout.join("") },
        {
            code: 0,
            removed: [],
            usage: "Usage: ./scripts/clean.sh [--dry-run]\n",
        },
    );
});

test("runCleanCli_ShortHelp_PrintsUsageWithoutRemoving", () => {
    // Arrange
    const fake = environment([{ path: "bin", kind: "directory" }]);

    // Act
    const code = runCleanCli(fake.env, ["-h"]);

    // Assert
    assert.deepEqual(
        { code, removed: fake.removed, usage: fake.stdout.join("") },
        {
            code: 0,
            removed: [],
            usage: "Usage: ./scripts/clean.sh [--dry-run]\n",
        },
    );
});

test("runCleanCli_DryRun_ListsWithoutRemoving", () => {
    // Arrange
    const fake = environment([{ path: "bin", kind: "directory" }]);

    // Act
    const code = runCleanCli(fake.env, ["--dry-run"]);

    // Assert
    assert.deepEqual(
        { code, removed: fake.removed, output: fake.stdout.join("") },
        {
            code: 0,
            removed: [],
            output: "would remove bin\n==> Dry run complete; nothing was removed.\n",
        },
    );
});

test("runCleanCli_NothingToClean_ReportsNothingToClean", () => {
    // Arrange
    const fake = environment([{ path: "keep.cs", kind: "file" }]);

    // Act
    const code = runCleanCli(fake.env);

    // Assert
    assert.deepEqual(
        { code, output: fake.stdout.join("") },
        { code: 0, output: "==> Nothing to clean.\n" },
    );
});

test("runCleanCli_Clean_RemovesArtifactsAndReportsCompletion", () => {
    // Arrange
    const fake = environment([{ path: "obj", kind: "directory" }]);

    // Act
    const code = runCleanCli(fake.env);

    // Assert
    assert.deepEqual(
        { code, removed: fake.removed, output: fake.stdout.join("") },
        {
            code: 0,
            removed: ["obj"],
            output:
                "removing obj\n" +
                "==> Clean complete. Run ./scripts/verify.sh for a full clean build.\n",
        },
    );
});

test("runCleanCli_UnknownArgument_ReportsUsage", () => {
    // Arrange
    const fake = environment([]);

    // Act
    const code = runCleanCli(fake.env, ["--wat"]);

    // Assert
    assert.deepEqual(
        { code, error: fake.stderr.join("") },
        {
            code: 1,
            error: "ERROR: unknown argument '--wat'. Usage: ./scripts/clean.sh [--dry-run]\n",
        },
    );
});

test("runCleanCli_DryRunWithExtraArgument_ReportsUsage", () => {
    // Arrange
    const fake = environment([{ path: "bin", kind: "directory" }]);

    // Act
    const code = runCleanCli(fake.env, ["--dry-run", "extra"]);

    // Assert
    assert.deepEqual(
        { code, removed: fake.removed, error: fake.stderr.join("") },
        {
            code: 1,
            removed: [],
            error: "ERROR: unknown argument '--dry-run extra'. Usage: ./scripts/clean.sh [--dry-run]\n",
        },
    );
});

test("runCleanCli_MissingGitignore_FailsWithRepoError", () => {
    // Arrange
    const fake = environment([], false);

    // Act
    const code = runCleanCli(fake.env);

    // Assert
    assert.deepEqual(
        { code, error: fake.stderr.join("") },
        {
            code: 1,
            error: "ERROR: clean.sh must live in the repository's scripts/ directory.\n",
        },
    );
});
