import assert from "node:assert/strict";
import {
    existsSync,
    mkdtempSync,
    mkdirSync,
    readFileSync,
    rmSync,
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
        writeFileSync(
            join(root, "README.md"),
            `# ${PLACEHOLDER}\n\n## Creating a new project from this template\n\nremove me\n\n## Next\n\nkeep\n`,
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
                readme: "# MyApp\n\n## Next\n\nkeep\n",
                targets:
                    "<Project>\n    <ItemGroup>keep</ItemGroup>\n</Project>\n",
                staleArtifactsGone: true,
            },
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
