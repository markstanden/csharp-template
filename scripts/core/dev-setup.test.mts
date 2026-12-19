import assert from "node:assert/strict";
import {
    chmodSync,
    existsSync,
    mkdtempSync,
    mkdirSync,
    readFileSync,
    rmSync,
    statSync,
    writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import {
    chmodPath,
    copyFile,
    fileExists,
    listDirectory,
    makeDirectory,
    readTextFile,
    readTextIfText,
    removePath,
    renamePath,
    writeTextFile,
} from "../adapters/fs.mts";
import {
    parseDevSetupArgs,
    PLACEHOLDER,
    projectNameError,
    renameProject,
    runDevSetupCli,
    stripTemplateOnlyBlocks,
    stripTemplateReadmeSection,
    type DevSetupEnvironment,
    type FileSystemPort,
} from "./dev-setup.mts";
import type { CommandOptions, CommandRunner } from "./command.mts";

const fsPort: FileSystemPort = {
    readTextFile,
    readTextIfText,
    writeTextFile,
    exists: fileExists,
    listDirectory,
    rename: renamePath,
    remove: removePath,
    chmod: chmodPath,
    makeDirectory,
    copyFile,
};

function environment(root: string): {
    env: DevSetupEnvironment;
    stdout: string[];
    stderr: string[];
} {
    const stdout: string[] = [];
    const stderr: string[] = [];
    return {
        stdout,
        stderr,
        env: {
            root,
            env: {},
            runner: () => ({ status: 0, stdout: "", stderr: "" }),
            findTool: () => null,
            isRoot: false,
            fs: fsPort,
            stdout: { write: (chunk) => stdout.push(chunk) },
            stderr: { write: (chunk) => stderr.push(chunk) },
        },
    };
}

test("parseDevSetupArgs_HelpAndExtraArguments_AreClassified", () => {
    // Arrange
    const cases = [
        { args: ["--help"], kind: "help" },
        { args: ["MyApp"], kind: "run" },
        { args: [], kind: "run" },
        { args: ["A", "B"], kind: "error" },
        { args: ["--help", "extra"], kind: "error" },
    ];

    // Act
    const kinds = cases.map(({ args }) => parseDevSetupArgs(args).kind);

    // Assert
    assert.deepEqual(
        kinds,
        cases.map(({ kind }) => kind),
    );
});

test("parseDevSetupArgs_Arguments_ReturnsExactParsedShape", () => {
    // Act
    const parsed = [
        parseDevSetupArgs([]),
        parseDevSetupArgs(["MyApp"]),
        parseDevSetupArgs(["--help"]),
        parseDevSetupArgs(["A", "B"]),
    ];

    // Assert
    assert.deepEqual(parsed, [
        { kind: "run" },
        { kind: "run", projectName: "MyApp" },
        { kind: "help" },
        {
            kind: "error",
            message: "Usage: ./scripts/dev-setup.sh [project-name]",
        },
    ]);
});

test("projectNameError_InvalidCharacters_ReportsAnError", () => {
    // Arrange
    const valid = projectNameError("MyApp");
    const invalid = projectNameError("my-app");

    // Act & Assert
    assert.deepEqual(
        { valid, invalidIsNull: invalid === null },
        { valid: null, invalidIsNull: false },
    );
});

test("projectNameError_BoundaryNames_AcceptLetterLedWordCharacters", () => {
    // Act
    const errors = ["A", "MyApp_2", "a1", "_Name", "1Name", "my-app"].map(
        (name) => projectNameError(name) === null,
    );

    // Assert
    assert.deepEqual(errors, [true, true, true, false, false, false]);
});

test("stripTemplateReadmeSection_TemplateSection_IsRemovedAndNextKept", () => {
    // Arrange
    const readme = [
        "# Title",
        "",
        "## Creating a new project from this template",
        "",
        "instructions",
        "",
        "## Development workflow",
        "",
        "kept",
    ].join("\n");

    // Act
    const stripped = stripTemplateReadmeSection(readme);

    // Assert
    assert.equal(
        stripped,
        "# Title\n\n## Development workflow\n\nkept",
        stripped,
    );
});

test("stripTemplateOnlyBlocks_MarkedAllowance_IsRemovedAndNeighboursKept", () => {
    // Arrange
    const text = [
        "<Project>",
        "    <!-- template-placeholder-only:start -->",
        "    <PropertyGroup>allow</PropertyGroup>",
        "    <!-- template-placeholder-only:end -->",
        "    <ItemGroup>keep</ItemGroup>",
        "</Project>",
        "",
    ].join("\n");

    // Act
    const stripped = stripTemplateOnlyBlocks(text);

    // Assert
    assert.equal(
        stripped,
        "<Project>\n    <ItemGroup>keep</ItemGroup>\n</Project>\n",
        stripped,
    );
});

test("stripTemplateOnlyBlocks_CrlfMarkers_AreRemovedAndNeighboursKept", () => {
    // Arrange
    const text = [
        "<Project>",
        "    <!-- template-placeholder-only:start -->",
        "    <PropertyGroup>allow</PropertyGroup>",
        "    <!-- template-placeholder-only:end -->",
        "    <ItemGroup>keep</ItemGroup>",
        "</Project>",
        "",
    ].join("\r\n");

    // Act
    const stripped = stripTemplateOnlyBlocks(text);

    // Assert
    assert.equal(
        stripped,
        "<Project>\r\n    <ItemGroup>keep</ItemGroup>\r\n</Project>\r\n",
    );
});

// Why use real-filesystem here: the rename step is filesystem work; a temporary fixture proves paths and contents both rewrite and self is excluded.
test("renameProject_TemplateFixture_RenamesPathsAndContents", () => {
    // Arrange
    const root = mkdtempSync(join(tmpdir(), "dev-setup-"));
    try {
        mkdirSync(join(root, "src", `${PLACEHOLDER}.Core`), {
            recursive: true,
        });
        mkdirSync(join(root, "scripts", "core"), { recursive: true });
        writeFileSync(
            join(
                root,
                "src",
                `${PLACEHOLDER}.Core`,
                `${PLACEHOLDER}.Core.csproj`,
            ),
            `<Project>${PLACEHOLDER}</Project>`,
        );
        writeFileSync(
            join(root, "scripts", "core", "dev-setup.mts"),
            `export const PLACEHOLDER = "${PLACEHOLDER}";`,
        );
        const markerTestSource = [
            "const fixture = [",
            "    '    <!-- template-placeholder-only:start -->',",
            "    '    <PropertyGroup>allow</PropertyGroup>',",
            "    '    <!-- template-placeholder-only:end -->',",
            "].join('\\n');",
            "",
        ].join("\n");
        writeFileSync(
            join(root, "scripts", "core", "dev-setup.test.mts"),
            markerTestSource,
        );
        const notesSource =
            "literal <!-- template-placeholder-only:start -->\nstill here\nliteral <!-- template-placeholder-only:end -->\n";
        writeFileSync(join(root, "notes.txt"), notesSource);
        writeFileSync(
            join(root, "README.md"),
            `# \`${PLACEHOLDER}\`\n\n## Creating a new project from this template\n\nremove me\n\n## Next\n\nkeep\n`,
        );
        writeFileSync(
            join(root, "Directory.Build.targets"),
            [
                "<Project>",
                "    <!-- template-placeholder-only:start -->",
                `    <PropertyGroup Condition="'$(MSBuildProjectName)' == '${PLACEHOLDER}.Core'">allow</PropertyGroup>`,
                "    <!-- template-placeholder-only:end -->",
                "    <ItemGroup>keep</ItemGroup>",
                "</Project>",
                "",
            ].join("\n"),
        );
        mkdirSync(join(root, "bin"), { recursive: true });
        writeFileSync(join(root, "bin", "stale.dll"), "old");
        const fake = environment(root);

        // Act
        const code = renameProject(fake.env, "MyApp");

        // Assert
        assert.deepEqual(
            {
                code,
                projectExists: existsSync(
                    join(root, "src", "MyApp.Core", "MyApp.Core.csproj"),
                ),
                content: readFileSync(
                    join(root, "src", "MyApp.Core", "MyApp.Core.csproj"),
                    "utf8",
                ),
                selfUntouched: readFileSync(
                    join(root, "scripts", "core", "dev-setup.mts"),
                    "utf8",
                ),
                readme: readFileSync(join(root, "README.md"), "utf8"),
                testFixtureUntouched: readFileSync(
                    join(root, "scripts", "core", "dev-setup.test.mts"),
                    "utf8",
                ),
                notesUntouched: readFileSync(join(root, "notes.txt"), "utf8"),
                targets: readFileSync(
                    join(root, "Directory.Build.targets"),
                    "utf8",
                ),
                staleArtifactsGone: !existsSync(join(root, "bin")),
            },
            {
                code: 0,
                projectExists: true,
                content: "<Project>MyApp</Project>",
                selfUntouched: `export const PLACEHOLDER = "${PLACEHOLDER}";`,
                readme: "# `MyApp`\n\n## Next\n\nkeep\n",
                testFixtureUntouched: markerTestSource,
                notesUntouched: notesSource,
                targets:
                    "<Project>\n    <ItemGroup>keep</ItemGroup>\n</Project>\n",
                staleArtifactsGone: true,
            },
        );
    } finally {
        rmSync(root, { recursive: true, force: true });
    }
});

test("runDevSetupCli_Success_ReportsStepsRunsCommandsAndWritesEnv", () => {
    // Arrange
    const fake = createFakeEnvironment({
        files: successFiles(),
        dirs: ["/repo/scripts"],
    });

    // Act
    const code = runDevSetupCli(fake.env);

    // Assert
    assert.deepEqual(
        {
            code,
            calls: fake.calls,
            makeDirs: fake.makeDirs,
            stdout: fake.stdout.join(""),
            stderr: fake.stderr.join(""),
        },
        {
            code: 0,
            calls: [
                {
                    command: "dotnet",
                    args: ["--version"],
                    options: { cwd: "/repo", env: {} },
                },
                {
                    command: "/usr/bin/node",
                    args: ["--version"],
                    options: { cwd: "/repo", env: {} },
                },
                {
                    command: "dotnet",
                    args: ["tool", "restore"],
                    options: { cwd: "/repo", env: {}, stream: true },
                },
                {
                    command: "npm",
                    args: ["ci", "--no-audit", "--no-fund"],
                    options: { cwd: "/repo", env: {}, stream: true },
                },
                {
                    command: "git",
                    args: ["config", "core.hooksPath", "/repo/.githooks"],
                    options: { cwd: "/repo", env: {} },
                },
            ],
            makeDirs: ["/repo"],
            stdout:
                "\n==> Checking dev dependencies...\n" +
                "ok   git\n" +
                "ok   shellcheck (script linting)\n" +
                "ok   dotnet SDK 10.0.100\n" +
                "ok   node v26.0.0\n" +
                "ok   npm\n" +
                "\n==> Restoring local .NET tools (roslyn-language-server, dotnet-stryker)...\n" +
                "\n==> Installing Node dev dependencies (npm ci)...\n" +
                "\n==> Installing git hooks (core.hooksPath)...\n" +
                "     hooks installed at /repo/.githooks\n" +
                "\n==> Setting up environment overrides (.env)...\n" +
                "     created .env from .env.example\n" +
                "     loaded: FORMAT_ANALYZER_SEVERITY=warn\n" +
                "\n==> Dev setup complete. Run ./scripts/verify.sh to confirm the toolchain.\n",
            stderr: "",
        },
    );
});

// Why use real-filesystem here: executable bits are filesystem metadata; a temporary fixture proves the setup step restores them.
test("runDevSetupCli_Run_ChmodsScriptWrappersAndMutationRunner", () => {
    // Arrange
    const root = mkdtempSync(join(tmpdir(), "dev-setup-"));
    try {
        mkdirSync(join(root, "scripts", "lib"), { recursive: true });
        mkdirSync(join(root, "tools", "mutation"), { recursive: true });
        mkdirSync(join(root, ".githooks"), { recursive: true });
        writeFileSync(
            join(root, ".env.example"),
            "FORMAT_ANALYZER_SEVERITY=warn\n",
        );
        const wrappers = [
            join(root, "scripts", "verify.sh"),
            join(root, "tools", "mutation", "run.sh"),
            join(root, ".githooks", "pre-commit"),
        ];
        for (const wrapper of wrappers) {
            writeFileSync(wrapper, "#!/usr/bin/env bash\n");
            chmodSync(wrapper, 0o600);
        }
        const fake = environment(root);
        const env: DevSetupEnvironment = {
            ...fake.env,
            findTool: () => "/usr/bin/tool",
            runner: (command: string, args: readonly string[]) => ({
                status: 0,
                stdout:
                    command === "dotnet" && args[0] === "--version"
                        ? "10.0.100\n"
                        : "v26.0.0\n",
                stderr: "",
            }),
        };

        // Act
        const code = runDevSetupCli(env);

        // Assert
        assert.deepEqual(
            {
                code,
                modes: wrappers.map(
                    (wrapper) => statSync(wrapper).mode & 0o777,
                ),
            },
            { code: 0, modes: [0o750, 0o750, 0o750] },
        );
    } finally {
        rmSync(root, { recursive: true, force: true });
    }
});

test("renameProject_InvalidName_DoesNotTouchTheTree", () => {
    // Arrange
    const root = mkdtempSync(join(tmpdir(), "dev-setup-"));
    try {
        writeFileSync(join(root, "keep.txt"), PLACEHOLDER);
        const fake = environment(root);

        // Act
        const code = renameProject(fake.env, "bad-name");

        // Assert
        assert.deepEqual(
            { code, unchanged: readFileSync(join(root, "keep.txt"), "utf8") },
            { code: 1, unchanged: PLACEHOLDER },
        );
    } finally {
        rmSync(root, { recursive: true, force: true });
    }
});

interface FakeEnvironmentOptions {
    readonly files?: Record<string, string | null>;
    readonly dirs?: readonly string[];
    readonly env?: NodeJS.ProcessEnv;
    readonly tools?: Record<string, string | null>;
    readonly runner?: CommandRunner;
    readonly isRoot?: boolean;
}

interface RecordedCommand {
    readonly command: string;
    readonly args: readonly string[];
    readonly options?: CommandOptions;
}

interface FakeEnvironment {
    readonly env: DevSetupEnvironment;
    readonly stdout: string[];
    readonly stderr: string[];
    readonly files: Map<string, string | null>;
    readonly dirs: Set<string>;
    readonly removed: string[];
    readonly renamed: Array<readonly [string, string]>;
    readonly chmods: Array<readonly [string, number]>;
    readonly makeDirs: string[];
    readonly calls: RecordedCommand[];
}

function createFakeEnvironment(
    options: FakeEnvironmentOptions = {},
): FakeEnvironment {
    const files = new Map<string, string | null>(
        Object.entries(options.files ?? {}),
    );
    const dirs = new Set<string>(["/repo", ...(options.dirs ?? [])]);
    const removed: string[] = [];
    const renamed: Array<readonly [string, string]> = [];
    const chmods: Array<readonly [string, number]> = [];
    const makeDirs: string[] = [];
    const calls: RecordedCommand[] = [];
    const stdout: string[] = [];
    const stderr: string[] = [];
    const addParents = (path: string): void => {
        const lastSeparator = path.lastIndexOf("/");
        const directory =
            lastSeparator <= 0 ? "" : path.slice(0, lastSeparator);
        let current = "";
        for (const segment of directory.split("/")) {
            if (segment === "") {
                continue;
            }
            current = current === "" ? `/${segment}` : `${current}/${segment}`;
            dirs.add(current);
        }
    };
    for (const path of files.keys()) {
        addParents(path);
    }
    for (const dir of options.dirs ?? []) {
        addParents(dir);
    }
    const port: FileSystemPort = {
        readTextFile: (path) => {
            const value = files.get(path);
            if (value === undefined || value === null) {
                throw new Error(`missing text file ${path}`);
            }
            return value;
        },
        readTextIfText: (path) => {
            if (!files.has(path)) {
                throw new Error(`missing file ${path}`);
            }
            return files.get(path) ?? null;
        },
        writeTextFile: (path, contents) => {
            addParents(path);
            files.set(path, contents);
        },
        exists: (path) => files.has(path) || dirs.has(path),
        listDirectory: (path) => {
            const names = new Set<string>();
            for (const entry of [...dirs, ...files.keys()]) {
                if (!entry.startsWith(`${path}/`)) {
                    continue;
                }
                const rest = entry.slice(path.length + 1);
                if (rest === "" || rest.includes("/")) {
                    continue;
                }
                names.add(rest);
            }
            return [...names]
                .sort((left, right) => left.localeCompare(right))
                .map((name) => {
                    const full = `${path}/${name}`;
                    return {
                        name,
                        isDirectory: () => dirs.has(full),
                        isFile: () => files.has(full),
                    };
                });
        },
        rename: (source, destination) => {
            renamed.push([source, destination]);
            if (files.has(source)) {
                const value = files.get(source);
                files.delete(source);
                addParents(destination);
                files.set(destination, value ?? null);
            }
            for (const dir of [...dirs]) {
                if (dir === source || dir.startsWith(`${source}/`)) {
                    dirs.delete(dir);
                    dirs.add(destination + dir.slice(source.length));
                    for (const file of [...files.keys()]) {
                        if (file.startsWith(`${dir}/`)) {
                            const value = files.get(file);
                            files.delete(file);
                            files.set(
                                destination + file.slice(source.length),
                                value ?? null,
                            );
                        }
                    }
                }
            }
        },
        remove: (path) => {
            removed.push(path);
            for (const entry of [...files.keys()]) {
                if (entry === path || entry.startsWith(`${path}/`)) {
                    files.delete(entry);
                }
            }
            for (const dir of [...dirs]) {
                if (dir === path || dir.startsWith(`${path}/`)) {
                    dirs.delete(dir);
                }
            }
        },
        chmod: (path, mode) => {
            chmods.push([path, mode]);
        },
        makeDirectory: (path) => {
            makeDirs.push(path);
            addParents(path);
            dirs.add(path);
        },
        copyFile: (source, destination) => {
            if (!files.has(source)) {
                throw new Error(`missing source ${source}`);
            }
            const value = files.get(source);
            addParents(destination);
            files.set(destination, value ?? null);
        },
    };
    const defaultTools = [
        "git",
        "shellcheck",
        "dotnet",
        "node",
        "npm",
        "apt-get",
    ];
    const findTool = (name: string): string | null => {
        if (options.tools !== undefined && name in options.tools) {
            return options.tools[name] ?? null;
        }
        return defaultTools.includes(name) ? `/usr/bin/${name}` : null;
    };
    const runner: CommandRunner =
        options.runner ??
        ((command, args, options) => {
            calls.push({ command, args, options });
            if (args[0] === "--version") {
                return {
                    status: 0,
                    stdout: command.includes("node")
                        ? "v26.0.0\n"
                        : "10.0.100\n",
                    stderr: "",
                };
            }
            return { status: 0, stdout: "", stderr: "" };
        });
    return {
        env: {
            root: "/repo",
            env: options.env ?? {},
            runner,
            findTool,
            isRoot: options.isRoot ?? false,
            fs: port,
            stdout: { write: (chunk) => stdout.push(chunk) },
            stderr: { write: (chunk) => stderr.push(chunk) },
        },
        stdout,
        stderr,
        files,
        dirs,
        removed,
        renamed,
        chmods,
        makeDirs,
        calls,
    };
}

function successFiles(
    extra: Record<string, string | null> = {},
): Record<string, string | null> {
    return {
        "/repo/.env.example": "FORMAT_ANALYZER_SEVERITY=warn\n",
        ...extra,
    };
}

test("runDevSetupCli_Help_PrintsUsageWithoutRunningCommands", () => {
    // Arrange
    const fake = createFakeEnvironment();

    // Act
    const code = runDevSetupCli(fake.env, ["--help"]);

    // Assert
    assert.deepEqual(
        { code, usage: fake.stdout.join("") },
        {
            code: 0,
            usage:
                "Usage: ./scripts/dev-setup.sh [project-name]\n" +
                "  [project-name]  Rename the template placeholder, then set up dependencies, hooks, and .env.\n",
        },
    );
});

test("runDevSetupCli_ShortHelp_PrintsUsageWithoutRunningCommands", () => {
    // Arrange
    const fake = createFakeEnvironment();

    // Act
    const code = runDevSetupCli(fake.env, ["-h"]);

    // Assert
    assert.deepEqual(
        { code, usage: fake.stdout.join("") },
        {
            code: 0,
            usage:
                "Usage: ./scripts/dev-setup.sh [project-name]\n" +
                "  [project-name]  Rename the template placeholder, then set up dependencies, hooks, and .env.\n",
        },
    );
});

test("runDevSetupCli_ExtraArguments_ReportsUsageError", () => {
    // Arrange
    const fake = createFakeEnvironment();

    // Act
    const code = runDevSetupCli(fake.env, ["A", "B"]);

    // Assert
    assert.deepEqual(
        { code, error: fake.stderr.join("") },
        {
            code: 1,
            error: "ERROR: Usage: ./scripts/dev-setup.sh [project-name]\n",
        },
    );
});

test("runDevSetupCli_InvalidProjectName_StopsBeforeDependencyChecks", () => {
    // Arrange
    const fake = createFakeEnvironment();

    // Act
    const code = runDevSetupCli(fake.env, ["bad-name"]);

    // Assert
    assert.deepEqual(
        { code, error: fake.stderr.join("").includes("Invalid project name") },
        { code: 1, error: true },
    );
});

test("runDevSetupCli_SelfOnlyPlaceholder_WarnsNotPascalAndNotFound", () => {
    // Arrange
    const fake = createFakeEnvironment({
        files: successFiles({
            "/repo/scripts/core/dev-setup.mts": `export const PLACEHOLDER = "${PLACEHOLDER}";`,
        }),
    });

    // Act
    const code = runDevSetupCli(fake.env, ["myApp"]);

    // Assert
    assert.deepEqual(
        {
            code,
            pascalWarn: fake.stderr.join("").includes("not PascalCase"),
            notFoundWarn: fake.stderr
                .join("")
                .includes(`Placeholder '${PLACEHOLDER}' was not found`),
            renamed: fake.renamed.length,
        },
        { code: 0, pascalWarn: true, notFoundWarn: true, renamed: 0 },
    );
});

test("renameProject_PlaceholderPathsAndContents_RenamesFilesAndSkipsSelfBinaryPlain", () => {
    // Arrange
    const selfSource = `export const PLACEHOLDER = "${PLACEHOLDER}";`;
    const fake = createFakeEnvironment({
        files: {
            "/repo/scripts/core/dev-setup.mts": selfSource,
            [`/repo/${PLACEHOLDER}.txt`]: "root file",
            [`/repo/src/${PLACEHOLDER}.Core/${PLACEHOLDER}.Core.csproj`]: `<Project>${PLACEHOLDER}</Project>`,
            "/repo/bin.dat": null,
            "/repo/notes.txt": "no placeholder",
            "/repo/README.md": `# ${PLACEHOLDER}\n\n## Creating a new project from this template\n\nremove\n\n## Next\n\nkeep\n`,
        },
        dirs: [
            "/repo/scripts/core",
            "/repo/src",
            `/repo/src/${PLACEHOLDER}.Core`,
        ],
    });

    // Act
    const code = renameProject(fake.env, "MyApp");

    // Assert
    assert.deepEqual(
        {
            code,
            renamedRoot: fake.files.has("/repo/MyApp.txt"),
            csproj: fake.files.get("/repo/src/MyApp.Core/MyApp.Core.csproj"),
            self: fake.files.get("/repo/scripts/core/dev-setup.mts"),
            binaryUnchanged: fake.files.has("/repo/bin.dat"),
            notes: fake.files.get("/repo/notes.txt"),
            readme: fake.files.get("/repo/README.md"),
            stdout: fake.stdout.join(""),
            stderr: fake.stderr.join(""),
        },
        {
            code: 0,
            renamedRoot: true,
            csproj: "<Project>MyApp</Project>",
            self: selfSource,
            binaryUnchanged: true,
            notes: "no placeholder",
            readme: "# MyApp\n\n## Next\n\nkeep\n",
            stdout:
                `\n==> Renaming placeholder '${PLACEHOLDER}' to 'MyApp'...\n` +
                `     renamed ${PLACEHOLDER} to MyApp\n`,
            stderr: "",
        },
    );
});

test("renameProject_NoReadme_StillRenamesPlaceholderContentWithoutUnchangedPathRenames", () => {
    // Arrange
    const fake = createFakeEnvironment({
        files: { "/repo/note.txt": `hello ${PLACEHOLDER}` },
    });

    // Act
    const code = renameProject(fake.env, "MyApp");

    // Assert
    assert.deepEqual(
        { code, note: fake.files.get("/repo/note.txt"), renamed: fake.renamed },
        { code: 0, note: "hello MyApp", renamed: [] },
    );
});

test("renameProject_PlaceholderInNestedPathOnly_RenamesFileWithoutContentChange", () => {
    // Arrange
    const fake = createFakeEnvironment({
        files: {
            [`/repo/src/${PLACEHOLDER}.keep`]: "nothing to replace",
        },
    });

    // Act
    const code = renameProject(fake.env, "MyApp");

    // Assert
    assert.deepEqual(
        {
            code,
            renamed: fake.files.has("/repo/src/MyApp.keep"),
            content: fake.files.get("/repo/src/MyApp.keep"),
        },
        { code: 0, renamed: true, content: "nothing to replace" },
    );
});

test("renameProject_BinaryFileBeforePlaceholderContent_RenamesWithoutError", () => {
    // Arrange
    const fake = createFakeEnvironment({
        files: {
            "/repo/a.bin": null,
            "/repo/note.txt": PLACEHOLDER,
        },
    });

    // Act
    const code = renameProject(fake.env, "MyApp");

    // Assert
    assert.deepEqual(
        {
            code,
            binary: fake.files.get("/repo/a.bin"),
            note: fake.files.get("/repo/note.txt"),
        },
        { code: 0, binary: null, note: "MyApp" },
    );
});

test("renameProject_BinaryOnlyRepository_WarnsPlaceholderNotFound", () => {
    // Arrange
    const fake = createFakeEnvironment({
        files: { "/repo/a.bin": null },
    });

    // Act
    const code = renameProject(fake.env, "MyApp");

    // Assert
    assert.deepEqual(
        {
            code,
            warn: fake.stderr.join("").includes("was not found"),
            renamed: fake.renamed,
        },
        { code: 0, warn: true, renamed: [] },
    );
});

test("renameProject_ExcludedDirectories_AreSkippedBeforeStaleCleanup", () => {
    // Arrange
    const preserved = [".git", ".dotnet", ".config", "node_modules"];
    const stale = [
        "bin",
        "obj",
        "TestResults",
        "TestResult",
        ".mutation-testing",
    ];
    const files: Record<string, string | null> = {
        "/repo/note.txt": PLACEHOLDER,
    };
    for (const directory of [...preserved, ...stale]) {
        files[`/repo/${directory}/${PLACEHOLDER}.keep`] = PLACEHOLDER;
    }
    const fake = createFakeEnvironment({ files });

    // Act
    const code = renameProject(fake.env, "MyApp");

    // Assert
    assert.deepEqual(
        {
            code,
            preserved: Object.fromEntries(
                preserved.map((directory) => [
                    directory,
                    fake.files.get(`/repo/${directory}/${PLACEHOLDER}.keep`),
                ]),
            ),
            renamedExcludedPaths: fake.renamed.filter(([source, destination]) =>
                [...preserved, ...stale].some(
                    (directory) =>
                        source.startsWith(`/repo/${directory}/`) ||
                        destination.startsWith(`/repo/${directory}/`),
                ),
            ),
            removed: [...fake.removed].sort(),
        },
        {
            code: 0,
            preserved: Object.fromEntries(
                preserved.map((directory) => [directory, PLACEHOLDER]),
            ),
            renamedExcludedPaths: [],
            removed: stale.map((directory) => `/repo/${directory}`).sort(),
        },
    );
});

test("renameProject_SingleCharacterDirectory_RenamesNestedFile", () => {
    // Arrange
    const fake = createFakeEnvironment({
        files: { [`/repo/a/${PLACEHOLDER}.txt`]: "content" },
    });

    // Act
    const code = renameProject(fake.env, "MyApp");

    // Assert
    assert.deepEqual(
        {
            code,
            renamed: fake.files.has("/repo/a/MyApp.txt"),
            content: fake.files.get("/repo/a/MyApp.txt"),
        },
        { code: 0, renamed: true, content: "content" },
    );
});

test("renameProject_NestedPlaceholderDirectories_RenamesDeepestFirst", () => {
    // Arrange
    const nestedFile = `/repo/${PLACEHOLDER}/${PLACEHOLDER}/${PLACEHOLDER}.txt`;
    const fake = createFakeEnvironment({
        files: { [nestedFile]: PLACEHOLDER },
    });

    // Act
    const code = renameProject(fake.env, "MyApp");

    // Assert
    assert.deepEqual(
        {
            code,
            nested: fake.files.get("/repo/MyApp/MyApp/MyApp.txt"),
            oldPresent: fake.files.has(nestedFile),
        },
        { code: 0, nested: "MyApp", oldPresent: false },
    );
});

test("renameProject_StaleArtifacts_RemovesEveryStaleDirectoryAndPrunesNested", () => {
    // Arrange
    const fake = createFakeEnvironment({
        files: {
            "/repo/note.txt": PLACEHOLDER,
            "/repo/obj": "not a directory",
        },
        dirs: [
            "/repo/scripts",
            "/repo/TestResults",
            "/repo/TestResults/TestResult",
            "/repo/src/bin",
            "/repo/src/obj",
            "/repo/TestResult",
            "/repo/CodeCoverage",
            "/repo/.mutation-testing",
        ],
    });

    // Act
    const code = renameProject(fake.env, "MyApp");

    // Assert
    assert.deepEqual(
        { code, removed: [...fake.removed].sort() },
        {
            code: 0,
            removed: [
                "/repo/.mutation-testing",
                "/repo/CodeCoverage",
                "/repo/TestResult",
                "/repo/TestResults",
                "/repo/src/bin",
                "/repo/src/obj",
            ],
        },
    );
});

test("renameProject_StaleArtifactsInExcludedWalkDirs_AreNotRemoved", () => {
    // Arrange
    const fake = createFakeEnvironment({
        files: { "/repo/note.txt": PLACEHOLDER },
        dirs: [
            "/repo/.git/bin",
            "/repo/node_modules/obj",
            "/repo/src/CodeCoverage",
        ],
    });

    // Act
    const code = renameProject(fake.env, "MyApp");

    // Assert
    assert.deepEqual(
        { code, removed: fake.removed },
        { code: 0, removed: ["/repo/src/CodeCoverage"] },
    );
});

test("runDevSetupCli_PlaceholderPresentWithoutName_WarnsAndCompletes", () => {
    // Arrange
    const fake = createFakeEnvironment({
        files: successFiles({ "/repo/note.txt": PLACEHOLDER }),
    });

    // Act
    const code = runDevSetupCli(fake.env);

    // Assert
    assert.deepEqual(
        {
            code,
            warn: fake.stderr.join("").includes("placeholder is still present"),
            complete: fake.stdout.join("").includes("Dev setup complete"),
        },
        { code: 0, warn: true, complete: true },
    );
});

test("runDevSetupCli_ExistingEnvAndNonScriptEntries_ReportsWarnFallback", () => {
    // Arrange
    const fake = createFakeEnvironment({
        files: { "/repo/.env": "# empty\n", "/repo/scripts/clean.mts": "" },
        dirs: ["/repo/scripts"],
    });

    // Act
    const code = runDevSetupCli(fake.env);

    // Assert
    assert.deepEqual(
        {
            code,
            existing: fake.stdout.join("").includes(".env already exists"),
            loaded: fake.stdout
                .join("")
                .includes("FORMAT_ANALYZER_SEVERITY=warn"),
        },
        { code: 0, existing: true, loaded: true },
    );
});

test("runDevSetupCli_ChmodsOnlyShellScriptsAndSkipsAbsentHookAndRunner", () => {
    // Arrange
    const fake = createFakeEnvironment({
        files: successFiles({
            "/repo/scripts/verify.sh": "#!/bin/sh\n",
            "/repo/scripts/clean.mts": "// script\n",
        }),
        dirs: ["/repo/scripts"],
    });

    // Act
    const code = runDevSetupCli(fake.env);

    // Assert
    assert.deepEqual(
        { code, chmods: fake.chmods },
        { code: 0, chmods: [["/repo/scripts/verify.sh", 0o750]] },
    );
});

test("runDevSetupCli_MissingGit_FailsDependencyCheck", () => {
    // Arrange
    const fake = createFakeEnvironment({
        files: successFiles(),
        tools: { git: null },
    });

    // Act
    const code = runDevSetupCli(fake.env);

    // Assert
    assert.deepEqual(
        { code, error: fake.stderr.join("").includes("git is required") },
        { code: 1, error: true },
    );
});

test("runDevSetupCli_MissingShellcheckNoApt_ContinuesWithWarning", () => {
    // Arrange
    const fake = createFakeEnvironment({
        files: successFiles(),
        tools: { shellcheck: null, "apt-get": null },
    });

    // Act
    const code = runDevSetupCli(fake.env);

    // Assert
    assert.deepEqual(
        {
            code,
            warn: fake.stderr
                .join("")
                .includes("Could not install shellcheck automatically"),
        },
        { code: 0, warn: true },
    );
});

test("runDevSetupCli_MissingShellcheckUpdateFails_SkipsInstallAndWarns", () => {
    // Arrange
    const aptCalls: string[][] = [];
    const fake = createFakeEnvironment({
        files: successFiles(),
        tools: { shellcheck: null },
        runner: (command, args) => {
            if (command === "sudo" || command === "apt-get") {
                aptCalls.push([command, ...args]);
                return {
                    status: args.includes("update") ? 1 : 0,
                    stdout: "",
                    stderr: "",
                };
            }
            if (args[0] === "--version") {
                return {
                    status: 0,
                    stdout: command.includes("node")
                        ? "v26.0.0\n"
                        : "10.0.100\n",
                    stderr: "",
                };
            }
            return { status: 0, stdout: "", stderr: "" };
        },
    });

    // Act
    const code = runDevSetupCli(fake.env);

    // Assert
    assert.deepEqual(
        {
            code,
            aptCalls,
            installed: fake.stdout.join("").includes("installed via apt-get"),
            warn: fake.stderr
                .join("")
                .includes("Could not install shellcheck automatically"),
        },
        {
            code: 0,
            aptCalls: [["sudo", "apt-get", "update"]],
            installed: false,
            warn: true,
        },
    );
});

test("runDevSetupCli_ShellcheckRootInstallFails_ContinuesWithWarning", () => {
    // Arrange
    const fake = createFakeEnvironment({
        files: successFiles(),
        tools: { shellcheck: null },
        isRoot: true,
        runner: (command, args) => {
            if (args.includes("install")) {
                return { status: 1, stdout: "", stderr: "" };
            }
            if (args[0] === "--version") {
                return {
                    status: 0,
                    stdout: command.includes("node")
                        ? "v26.0.0\n"
                        : "10.0.100\n",
                    stderr: "",
                };
            }
            return { status: 0, stdout: "", stderr: "" };
        },
    });

    // Act
    const code = runDevSetupCli(fake.env);

    // Assert
    assert.deepEqual(
        {
            code,
            warn: fake.stderr
                .join("")
                .includes("Could not install shellcheck automatically"),
        },
        { code: 0, warn: true },
    );
});

test("runDevSetupCli_MissingShellcheckNonRoot_UsesSudoAptGet", () => {
    // Arrange
    const fake = createFakeEnvironment({
        files: successFiles(),
        tools: { shellcheck: null },
    });

    // Act
    const code = runDevSetupCli(fake.env);

    // Assert
    assert.deepEqual(
        {
            code,
            calls: fake.calls
                .filter((call) => call.command === "sudo")
                .map(({ command, args, options }) => ({
                    command,
                    args,
                    options,
                })),
            installing: fake.stdout
                .join("")
                .includes("\n==> Installing shellcheck via apt-get...\n"),
            installed: fake.stdout
                .join("")
                .includes("ok   shellcheck (installed via apt-get)"),
        },
        {
            code: 0,
            calls: [
                {
                    command: "sudo",
                    args: ["apt-get", "update"],
                    options: undefined,
                },
                {
                    command: "sudo",
                    args: ["apt-get", "install", "-y", "shellcheck"],
                    options: { stream: true },
                },
            ],
            installing: true,
            installed: true,
        },
    );
});

test("runDevSetupCli_MissingShellcheckRoot_UsesAptGetDirectly", () => {
    // Arrange
    const fake = createFakeEnvironment({
        files: successFiles(),
        tools: { shellcheck: null },
        isRoot: true,
    });

    // Act
    const code = runDevSetupCli(fake.env);

    // Assert
    assert.deepEqual(
        {
            code,
            calls: fake.calls
                .filter((call) => call.command === "apt-get")
                .map(({ command, args, options }) => ({
                    command,
                    args,
                    options,
                })),
        },
        {
            code: 0,
            calls: [
                {
                    command: "apt-get",
                    args: ["update"],
                    options: undefined,
                },
                {
                    command: "apt-get",
                    args: ["install", "-y", "shellcheck"],
                    options: { stream: true },
                },
            ],
        },
    );
});

test("runDevSetupCli_ShellcheckRootInstallSucceeds_ReportsInstalled", () => {
    // Arrange
    const fake = createFakeEnvironment({
        files: successFiles(),
        tools: { shellcheck: null },
        isRoot: true,
        runner: (command, args) => {
            if (args[0] === "--version") {
                return {
                    status: 0,
                    stdout: command.includes("node")
                        ? "v26.0.0\n"
                        : "10.0.100\n",
                    stderr: "",
                };
            }
            return { status: 0, stdout: "", stderr: "" };
        },
    });

    // Act
    const code = runDevSetupCli(fake.env);

    // Assert
    assert.deepEqual(
        {
            code,
            installed: fake.stdout
                .join("")
                .includes("ok   shellcheck (installed via apt-get)"),
        },
        { code: 0, installed: true },
    );
});

test("runDevSetupCli_BadDotnetVersion_FailsDependencyCheck", () => {
    // Arrange
    const fake = createFakeEnvironment({
        files: successFiles(),
        runner: (command, args) => {
            if (args[0] === "--version") {
                return {
                    status: 0,
                    stdout: command.includes("node")
                        ? "v26.0.0\n"
                        : "9.0.100\n",
                    stderr: "",
                };
            }
            return { status: 0, stdout: "", stderr: "" };
        },
    });

    // Act
    const code = runDevSetupCli(fake.env);

    // Assert
    assert.deepEqual(
        { code, error: fake.stderr.join("").includes("targets .NET 10.x") },
        { code: 1, error: true },
    );
});

test("runDevSetupCli_MissingDotnet_FailsDependencyCheck", () => {
    // Arrange
    const fake = createFakeEnvironment({
        files: successFiles(),
        tools: { dotnet: null },
    });

    // Act
    const code = runDevSetupCli(fake.env);

    // Assert
    assert.deepEqual(
        {
            code,
            error: fake.stderr.join("").includes(".NET SDK is not installed"),
        },
        { code: 1, error: true },
    );
});

test("runDevSetupCli_MissingNode_FailsDependencyCheck", () => {
    // Arrange
    const fake = createFakeEnvironment({
        files: successFiles(),
        tools: { node: null },
    });

    // Act
    const code = runDevSetupCli(fake.env);

    // Assert
    assert.deepEqual(
        { code, error: fake.stderr.join("").includes("Node 26+ is required") },
        { code: 1, error: true },
    );
});

test("runDevSetupCli_MissingNpm_FailsDependencyCheck", () => {
    // Arrange
    const fake = createFakeEnvironment({
        files: successFiles(),
        tools: { npm: null },
    });

    // Act
    const code = runDevSetupCli(fake.env);

    // Assert
    assert.deepEqual(
        { code, error: fake.stderr.join("") },
        {
            code: 1,
            error:
                "ERROR: npm is required to install Node dev dependencies. " +
                "Install it with Node.js 26+ and re-run this script.\n",
        },
    );
});

test("runDevSetupCli_Run_InstallsNodeDependenciesWithNpmCi", () => {
    // Arrange
    const fake = createFakeEnvironment({ files: successFiles() });

    // Act
    const code = runDevSetupCli(fake.env);

    // Assert
    assert.deepEqual(
        {
            code,
            npmCalls: fake.calls.filter((call) => call.command === "npm"),
        },
        {
            code: 0,
            npmCalls: [
                {
                    command: "npm",
                    args: ["ci", "--no-audit", "--no-fund"],
                    options: { cwd: "/repo", env: {}, stream: true },
                },
            ],
        },
    );
});

test("runDevSetupCli_DotnetVersionCommandFails_FailsDependencyCheck", () => {
    // Arrange
    const fake = createFakeEnvironment({
        files: successFiles(),
        runner: (command, args) => {
            if (command === "dotnet" && args[0] === "--version") {
                return { status: 1, stdout: "10.0.100\n", stderr: "" };
            }
            if (args[0] === "--version") {
                return {
                    status: 0,
                    stdout: command.includes("node")
                        ? "v26.0.0\n"
                        : "10.0.100\n",
                    stderr: "",
                };
            }
            return { status: 0, stdout: "", stderr: "" };
        },
    });

    // Act
    const code = runDevSetupCli(fake.env);

    // Assert
    assert.deepEqual(
        { code, error: fake.stderr.join("").includes("Found .NET SDK") },
        { code: 1, error: true },
    );
});

test("runDevSetupCli_OldNodeVersion_FailsDependencyCheck", () => {
    // Arrange
    const fake = createFakeEnvironment({
        files: successFiles(),
        runner: (command, args) => {
            if (args[0] === "--version") {
                return {
                    status: 0,
                    stdout: command.includes("node")
                        ? "v22.0.0\n"
                        : "10.0.100\n",
                    stderr: "",
                };
            }
            return { status: 0, stdout: "", stderr: "" };
        },
    });

    // Act
    const code = runDevSetupCli(fake.env);

    // Assert
    assert.deepEqual(
        { code, error: fake.stderr.join("").includes("Node 26+ is required") },
        { code: 1, error: true },
    );
});

test("runDevSetupCli_UnparsableNodeVersion_FailsDependencyCheck", () => {
    // Arrange
    const fake = createFakeEnvironment({
        files: successFiles(),
        runner: (command, args) => {
            if (args[0] === "--version") {
                return {
                    status: 0,
                    stdout: command.includes("node")
                        ? "unknown\n"
                        : "10.0.100\n",
                    stderr: "",
                };
            }
            return { status: 0, stdout: "", stderr: "" };
        },
    });

    // Act
    const code = runDevSetupCli(fake.env);

    // Assert
    assert.deepEqual(
        { code, error: fake.stderr.join("").includes("Node 26+ is required") },
        { code: 1, error: true },
    );
});

test("runDevSetupCli_NodeVersionWithLeadingText_FailsDependencyCheck", () => {
    // Arrange
    const fake = createFakeEnvironment({
        files: successFiles(),
        runner: (command, args) => {
            if (args[0] === "--version") {
                return {
                    status: 0,
                    stdout: command.includes("node")
                        ? "node v26.0.0\n"
                        : "10.0.100\n",
                    stderr: "",
                };
            }
            return { status: 0, stdout: "", stderr: "" };
        },
    });

    // Act
    const code = runDevSetupCli(fake.env);

    // Assert
    assert.deepEqual(
        {
            code,
            error: fake.stderr.join("").includes("found node v26.0.0"),
        },
        { code: 1, error: true },
    );
});

test("runDevSetupCli_NodeVersionCommandFails_FailsDependencyCheck", () => {
    // Arrange
    const fake = createFakeEnvironment({
        files: successFiles(),
        runner: (command, args) => {
            if (args[0] === "--version") {
                return {
                    status: command.includes("node") ? 1 : 0,
                    stdout: command.includes("node")
                        ? "v26.0.0\n"
                        : "10.0.100\n",
                    stderr: "",
                };
            }
            return { status: 0, stdout: "", stderr: "" };
        },
    });

    // Act
    const code = runDevSetupCli(fake.env);

    // Assert
    assert.deepEqual(
        { code, error: fake.stderr.join("").includes("Node 26+ is required") },
        { code: 1, error: true },
    );
});

test("runDevSetupCli_DotnetRootMissingRuntime_Warns", () => {
    // Arrange
    const fake = createFakeEnvironment({
        files: successFiles(),
        env: { DOTNET_ROOT: "/missing-dotnet" },
    });

    // Act
    const code = runDevSetupCli(fake.env);

    // Assert
    assert.deepEqual(
        { code, error: fake.stderr.join("") },
        {
            code: 0,
            error:
                "WARN: DOTNET_ROOT is set to '/missing-dotnet' but no .NET runtime is installed there;\n" +
                "WARN: apphost tools (roslyn-language-server) will fail to launch. Unset it or point it\n" +
                "WARN: at your .NET install (e.g. /usr/lib/dotnet), then re-run this script.\n",
        },
    );
});

test("runDevSetupCli_DotnetRootEmpty_DoesNotWarn", () => {
    // Arrange
    const fake = createFakeEnvironment({
        files: successFiles(),
        env: { DOTNET_ROOT: "" },
    });

    // Act
    const code = runDevSetupCli(fake.env);

    // Assert
    assert.deepEqual(
        { code, stderr: fake.stderr.join("") },
        { code: 0, stderr: "" },
    );
});

test("runDevSetupCli_DotnetRootWithRuntime_DoesNotWarn", () => {
    // Arrange
    const fake = createFakeEnvironment({
        files: successFiles(),
        dirs: ["/valid-dotnet/shared/Microsoft.NETCore.App"],
        env: { DOTNET_ROOT: "/valid-dotnet" },
    });

    // Act
    const code = runDevSetupCli(fake.env);

    // Assert
    assert.deepEqual(
        { code, stderr: fake.stderr.join("") },
        { code: 0, stderr: "" },
    );
});

test("runDevSetupCli_RestoreToolsFailure_ReturnsStatus", () => {
    // Arrange
    const fake = createFakeEnvironment({
        files: successFiles(),
        runner: (command, args) => {
            if (command === "dotnet" && args[0] === "tool") {
                return { status: 3, stdout: "", stderr: "" };
            }
            if (args[0] === "--version") {
                return {
                    status: 0,
                    stdout: command.includes("node")
                        ? "v26.0.0\n"
                        : "10.0.100\n",
                    stderr: "",
                };
            }
            return { status: 0, stdout: "", stderr: "" };
        },
    });

    // Act
    const code = runDevSetupCli(fake.env);

    // Assert
    assert.equal(code, 3);
});

test("runDevSetupCli_HooksFailure_ReturnsStatus", () => {
    // Arrange
    const fake = createFakeEnvironment({
        files: successFiles(),
        runner: (command, args) => {
            if (command === "git") {
                return { status: 4, stdout: "", stderr: "" };
            }
            if (args[0] === "--version") {
                return {
                    status: 0,
                    stdout: command.includes("node")
                        ? "v26.0.0\n"
                        : "10.0.100\n",
                    stderr: "",
                };
            }
            return { status: 0, stdout: "", stderr: "" };
        },
    });

    // Act
    const code = runDevSetupCli(fake.env);

    // Assert
    assert.equal(code, 4);
});

test("runDevSetupCli_NodeDependencyInstallFailure_ReturnsStatus", () => {
    // Arrange
    const fake = createFakeEnvironment({
        files: successFiles(),
        runner: (command, args) => {
            if (command === "npm") {
                return { status: 5, stdout: "", stderr: "" };
            }
            if (args[0] === "--version") {
                return {
                    status: 0,
                    stdout: command.includes("node")
                        ? "v26.0.0\n"
                        : "10.0.100\n",
                    stderr: "",
                };
            }
            return { status: 0, stdout: "", stderr: "" };
        },
    });

    // Act
    const code = runDevSetupCli(fake.env);

    // Assert
    assert.equal(code, 5);
});
