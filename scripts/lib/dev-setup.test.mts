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
    PLACEHOLDER,
    parseDevSetupArgs,
    projectNameError,
    renameProject,
    runDevSetupCli,
    stripTemplateOnlyBlocks,
    stripTemplateReadmeSection,
    type DevSetupEnvironment,
} from "./dev-setup.mts";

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
    ];

    // Act
    const kinds = cases.map(({ args }) => parseDevSetupArgs(args).kind);

    // Assert
    assert.deepEqual(
        kinds,
        cases.map(({ kind }) => kind),
    );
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

// Why use real-filesystem here: the rename step is filesystem work; a temporary fixture proves paths and contents both rewrite and self is excluded.
test("renameProject_TemplateFixture_RenamesPathsAndContents", () => {
    // Arrange
    const root = mkdtempSync(join(tmpdir(), "dev-setup-"));
    try {
        mkdirSync(join(root, "src", `${PLACEHOLDER}.Core`), {
            recursive: true,
        });
        mkdirSync(join(root, "scripts", "lib"), { recursive: true });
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
            join(root, "scripts", "lib", "dev-setup.mts"),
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
            join(root, "scripts", "lib", "dev-setup.test.mts"),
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
                    join(root, "scripts", "lib", "dev-setup.mts"),
                    "utf8",
                ),
                readme: readFileSync(join(root, "README.md"), "utf8"),
                testFixtureUntouched: readFileSync(
                    join(root, "scripts", "lib", "dev-setup.test.mts"),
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
        fake.env.findTool = () => "/usr/bin/tool";
        fake.env.runner = (command, args) => ({
            status: 0,
            stdout:
                command === "dotnet" && args[0] === "--version"
                    ? "10.0.100\n"
                    : "v26.0.0\n",
            stderr: "",
        });

        // Act
        const code = runDevSetupCli(fake.env);

        // Assert
        assert.deepEqual(
            {
                code,
                modes: wrappers.map(
                    (wrapper) => statSync(wrapper).mode & 0o111,
                ),
            },
            { code: 0, modes: [0o111, 0o111, 0o111] },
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
