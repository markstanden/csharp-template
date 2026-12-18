#!/usr/bin/env node
import {
    chmodSync,
    copyFileSync,
    existsSync,
    mkdirSync,
    readdirSync,
    readFileSync,
    renameSync,
    rmSync,
    writeFileSync,
    type Dirent,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { parseEnvFile } from "./env-file.mts";
import { isMainModuleEntry } from "./main-module.mts";
import { createCommandRunner, type CommandRunner } from "./runner.mts";
import { findExecutable, isExecutableFile } from "./tool-bin.mts";

/** The canonical template placeholder. */
export const PLACEHOLDER = "__dotnet_template__";

const SELF_PATH = "scripts/lib/dev-setup.mts";
const STALE_ARTIFACT_DIRS = new Set([
    "bin",
    "obj",
    "TestResults",
    "TestResult",
    "CodeCoverage",
    ".mutation-testing",
]);
const EXCLUDED_DIRS = new Set([
    ".git",
    "bin",
    "obj",
    "TestResults",
    "TestResult",
    ".dotnet",
    ".config",
    ".mutation-testing",
    "node_modules",
]);

/** Injected environment for the dev-setup script. */
export interface DevSetupEnvironment {
    /** Repository root. */
    readonly root: string;
    /** Process environment. */
    readonly env: NodeJS.ProcessEnv;
    /** Command runner. */
    readonly runner: CommandRunner;
    /** Look up an executable on PATH. */
    readonly findTool: (name: string) => string | null;
    /** True when running as root (used by apt-get installs). */
    readonly isRoot: boolean;
    /** Standard output stream. */
    readonly stdout: { write: (chunk: string) => void };
    /** Standard error stream. */
    readonly stderr: { write: (chunk: string) => void };
}

/** Parsed command-line shape for dev-setup. */
export type DevSetupArgs =
    | { readonly kind: "help" }
    | { readonly kind: "error"; readonly message: string }
    | { readonly kind: "run"; readonly projectName?: string };

/**
 * Parse dev-setup arguments.
 *
 * @param args The raw command-line arguments.
 * @returns The parsed argument shape.
 */
export function parseDevSetupArgs(args: readonly string[]): DevSetupArgs {
    if (args.length === 1 && (args[0] === "--help" || args[0] === "-h")) {
        return { kind: "help" };
    }
    if (args.length > 1) {
        return {
            kind: "error",
            message: "Usage: ./scripts/dev-setup.sh [project-name]",
        };
    }
    return args.length === 1
        ? { kind: "run", projectName: args[0] }
        : { kind: "run" };
}

/**
 * Validate a project name for the rename step.
 *
 * @param name The candidate project name.
 * @returns An error message, or null when valid.
 */
export function projectNameError(name: string): string | null {
    if (!/^[A-Za-z][A-Za-z0-9_]*$/u.test(name)) {
        return `Invalid project name '${name}'. Use letters, digits, and underscores, starting with a letter.`;
    }
    return null;
}

/**
 * Remove the template-only README section from the text.
 *
 * @param text The README contents.
 * @returns The README without the "Creating a new project" section.
 */
export function stripTemplateReadmeSection(text: string): string {
    const lines = text.split("\n");
    const kept: string[] = [];
    let skipping = false;
    for (const line of lines) {
        if (line === "## Creating a new project from this template") {
            skipping = true;
            continue;
        }
        if (skipping && line.startsWith("## ")) {
            skipping = false;
        }
        if (!skipping) {
            kept.push(line);
        }
    }
    return kept.join("\n");
}

/**
 * Remove marked template-only XML blocks (placeholder allowances that must not
 * survive into the renamed project).
 *
 * @param text The file contents.
 * @returns The text without the marked blocks.
 */
export function stripTemplateOnlyBlocks(text: string): string {
    const kept: string[] = [];
    let skipping = false;
    for (const rawLine of text.split("\n")) {
        const line = rawLine.replaceAll("\r", "");
        if (line.includes("<!-- template-placeholder-only:start -->")) {
            skipping = true;
            continue;
        }
        if (
            skipping &&
            line.includes("<!-- template-placeholder-only:end -->")
        ) {
            skipping = false;
            continue;
        }
        if (!skipping) {
            kept.push(rawLine);
        }
    }
    return kept.join("\n");
}

function walkRepository(
    root: string,
    dir = "",
): { files: string[]; dirs: string[] } {
    const files: string[] = [];
    const dirs: string[] = [];
    const absoluteDir = dir === "" ? root : join(root, ...dir.split("/"));
    for (const dirent of readdirSync(absoluteDir, { withFileTypes: true })) {
        if (EXCLUDED_DIRS.has(dirent.name)) {
            continue;
        }
        const relativePath = dir === "" ? dirent.name : `${dir}/${dirent.name}`;
        if (dirent.isDirectory()) {
            dirs.push(relativePath);
            const child = walkRepository(root, relativePath);
            files.push(...child.files);
            dirs.push(...child.dirs);
        } else if (dirent.isFile()) {
            files.push(relativePath);
        }
    }
    return { files, dirs };
}

function readTextIfText(path: string): string | null {
    const buffer = readFileSync(path);
    if (buffer.includes(0)) {
        return null;
    }
    return buffer.toString("utf8");
}

function placeholderRemains(root: string): boolean {
    const { files } = walkRepository(root);
    return files.some((file) => {
        if (file === SELF_PATH) {
            return false;
        }
        if (file.split("/").some((segment) => segment.includes(PLACEHOLDER))) {
            return true;
        }
        const text = readTextIfText(join(root, ...file.split("/")));
        return text !== null && text.includes(PLACEHOLDER);
    });
}

function renamePath(root: string, relativePath: string, name: string): void {
    const separator = relativePath.lastIndexOf("/");
    const directory = separator === -1 ? "" : relativePath.slice(0, separator);
    const base =
        separator === -1 ? relativePath : relativePath.slice(separator + 1);
    const nextBase = base.replaceAll(PLACEHOLDER, name);
    if (nextBase === base) {
        return;
    }
    const source = join(root, ...relativePath.split("/"));
    const destination = join(
        root,
        ...(directory === "" ? [] : directory.split("/")),
        nextBase,
    );
    renameSync(source, destination);
}

function renameRepositoryPaths(root: string, name: string): void {
    const initial = walkRepository(root);
    for (const file of initial.files) {
        renamePath(root, file, name);
    }
    const directories = [...initial.dirs].sort(
        (left, right) => right.split("/").length - left.split("/").length,
    );
    for (const directory of directories) {
        renamePath(root, directory, name);
    }
}

function replacePlaceholderInContents(root: string, name: string): void {
    const { files } = walkRepository(root);
    for (const file of files) {
        if (file === SELF_PATH) {
            continue;
        }
        const absolute = join(root, ...file.split("/"));
        const text = readTextIfText(absolute);
        if (text === null) {
            continue;
        }
        const updated = stripTemplateOnlyBlocks(
            text.replaceAll(PLACEHOLDER, name),
        );
        if (updated !== text) {
            writeFileSync(absolute, updated, "utf8");
        }
    }
}

function removeReadmeTemplateSection(root: string): void {
    const readmePath = join(root, "README.md");
    if (!existsSync(readmePath)) {
        return;
    }
    writeFileSync(
        readmePath,
        stripTemplateReadmeSection(readFileSync(readmePath, "utf8")),
        "utf8",
    );
}

function removeStaleArtifactEntry(
    root: string,
    dir: string,
    dirent: Dirent,
): void {
    if (dirent.name === ".git" || dirent.name === "node_modules") {
        return;
    }
    if (!dirent.isDirectory()) {
        return;
    }
    const relativePath = dir === "" ? dirent.name : `${dir}/${dirent.name}`;
    if (STALE_ARTIFACT_DIRS.has(dirent.name)) {
        rmSync(join(root, ...relativePath.split("/")), {
            recursive: true,
            force: true,
        });
        return;
    }
    removeStaleArtifacts(root, relativePath);
}

function removeStaleArtifacts(root: string, dir = ""): void {
    const absoluteDir = dir === "" ? root : join(root, ...dir.split("/"));
    for (const dirent of readdirSync(absoluteDir, { withFileTypes: true })) {
        removeStaleArtifactEntry(root, dir, dirent);
    }
}

/**
 * Rename the template placeholder across files, folders and contents.
 *
 * @param environment The repository environment.
 * @param name The project name to substitute.
 * @returns Exit code 0 on success, or 1 on an invalid project name.
 */
export function renameProject(
    environment: DevSetupEnvironment,
    name: string,
): number {
    const error = projectNameError(name);
    if (error !== null) {
        environment.stderr.write(`${error}\n`);
        return 1;
    }
    if (!/^[A-Z]/u.test(name)) {
        environment.stderr.write(
            `WARN: Project name '${name}' is not PascalCase (expected an uppercase first letter).\n`,
        );
    }
    if (!placeholderRemains(environment.root)) {
        environment.stderr.write(
            `WARN: Placeholder '${PLACEHOLDER}' was not found; nothing to rename.\n`,
        );
        return 0;
    }
    environment.stdout.write(
        `\n==> Renaming placeholder '${PLACEHOLDER}' to '${name}'...\n`,
    );
    renameRepositoryPaths(environment.root, name);
    replacePlaceholderInContents(environment.root, name);
    removeReadmeTemplateSection(environment.root);
    removeStaleArtifacts(environment.root);
    environment.stdout.write(`     renamed ${PLACEHOLDER} to ${name}\n`);
    return 0;
}

function installShellcheck(environment: DevSetupEnvironment): boolean {
    if (environment.findTool("apt-get") === null) {
        return false;
    }
    environment.stdout.write("\n==> Installing shellcheck via apt-get...\n");
    const command = environment.isRoot ? "apt-get" : "sudo";
    const aptPrefix = environment.isRoot ? [] : ["apt-get"];
    const update = environment.runner(command, [...aptPrefix, "update"]);
    if (update.status !== 0) {
        return false;
    }
    const install = environment.runner(
        command,
        [...aptPrefix, "install", "-y", "shellcheck"],
        { stream: true },
    );
    return install.status === 0;
}

function applyRequestedRename(
    environment: DevSetupEnvironment,
    parsed: DevSetupArgs,
): number {
    if (parsed.kind !== "run") {
        return 0;
    }
    if (parsed.projectName !== undefined) {
        return renameProject(environment, parsed.projectName);
    }
    if (placeholderRemains(environment.root)) {
        environment.stderr.write(
            "WARN: The template placeholder is still present. Run './scripts/dev-setup.sh <ProjectName>' to rename it.\n",
        );
    }
    return 0;
}

function checkGit(environment: DevSetupEnvironment): number | null {
    if (environment.findTool("git") === null) {
        environment.stderr.write(
            "ERROR: git is required to develop this repository. Install it and re-run this script.\n",
        );
        return 1;
    }
    environment.stdout.write("ok   git\n");
    return null;
}

function checkShellcheck(environment: DevSetupEnvironment): void {
    if (environment.findTool("shellcheck") !== null) {
        environment.stdout.write("ok   shellcheck (script linting)\n");
        return;
    }
    if (installShellcheck(environment)) {
        environment.stdout.write("ok   shellcheck (installed via apt-get)\n");
        return;
    }
    environment.stderr.write(
        "WARN: Could not install shellcheck automatically. Install it from https://www.shellcheck.net/ and re-run.\n",
    );
}

function checkDotnet(environment: DevSetupEnvironment): number | null {
    if (environment.findTool("dotnet") === null) {
        environment.stderr.write(
            "ERROR: The .NET SDK is not installed. Install it from https://dotnet.microsoft.com/download (SDK 10.0+) and re-run this script.\n",
        );
        return 1;
    }
    const result = environment.runner("dotnet", ["--version"], {
        cwd: environment.root,
        env: environment.env,
    });
    const version = result.stdout.trim();
    if (result.status !== 0 || !version.startsWith("10.")) {
        environment.stderr.write(
            `ERROR: Found .NET SDK ${version}; this repository targets .NET 10.x.\n`,
        );
        return 1;
    }
    environment.stdout.write(`ok   dotnet SDK ${version}\n`);
    return null;
}

function checkNode(environment: DevSetupEnvironment): number | null {
    const node = environment.findTool("node");
    if (node === null) {
        environment.stderr.write(
            "ERROR: Node 26+ is required for the script tooling.\n",
        );
        return 1;
    }
    const result = environment.runner(node, ["--version"], {
        cwd: environment.root,
        env: environment.env,
    });
    const version = result.stdout.trim();
    const match = /^v(\d+)\./u.exec(version);
    if (result.status !== 0 || match === null || Number(match[1]) < 26) {
        environment.stderr.write(
            `ERROR: Node 26+ is required for the script tooling; found ${version}.\n`,
        );
        return 1;
    }
    environment.stdout.write(`ok   node ${version}\n`);
    return null;
}

function warnStaleDotnetRoot(environment: DevSetupEnvironment): void {
    const dotnetRoot = environment.env.DOTNET_ROOT;
    if (dotnetRoot === undefined || dotnetRoot === "") {
        return;
    }
    if (existsSync(join(dotnetRoot, "shared", "Microsoft.NETCore.App"))) {
        return;
    }
    environment.stderr.write(
        `WARN: DOTNET_ROOT is set to '${dotnetRoot}' but no .NET runtime is installed there;\n` +
            "WARN: apphost tools (roslyn-language-server) will fail to launch. Unset it or point it\n" +
            "WARN: at your .NET install (e.g. /usr/lib/dotnet), then re-run this script.\n",
    );
}

function checkDependencies(environment: DevSetupEnvironment): number | null {
    environment.stdout.write("\n==> Checking dev dependencies...\n");
    const gitStatus = checkGit(environment);
    if (gitStatus !== null) {
        return gitStatus;
    }
    checkShellcheck(environment);
    const dotnetStatus = checkDotnet(environment);
    if (dotnetStatus !== null) {
        return dotnetStatus;
    }
    const nodeStatus = checkNode(environment);
    if (nodeStatus !== null) {
        return nodeStatus;
    }
    warnStaleDotnetRoot(environment);
    return null;
}

function restoreTools(environment: DevSetupEnvironment): number {
    environment.stdout.write(
        "\n==> Restoring local .NET tools (roslyn-language-server, dotnet-stryker)...\n",
    );
    return environment.runner("dotnet", ["tool", "restore"], {
        cwd: environment.root,
        env: environment.env,
        stream: true,
    }).status;
}

function ensureExecutableBits(environment: DevSetupEnvironment): void {
    const scriptsDir = join(environment.root, "scripts");
    for (const name of readdirSync(scriptsDir)) {
        if (name.endsWith(".sh")) {
            chmodSync(join(scriptsDir, name), 0o755);
        }
    }
    const hook = join(environment.root, ".githooks", "pre-commit");
    if (existsSync(hook)) {
        chmodSync(hook, 0o755);
    }
    const mutationRunner = join(
        environment.root,
        "tools",
        "mutation",
        "run.sh",
    );
    if (existsSync(mutationRunner)) {
        chmodSync(mutationRunner, 0o755);
    }
}

function installHooks(environment: DevSetupEnvironment): number {
    environment.stdout.write(
        "\n==> Installing git hooks (core.hooksPath)...\n",
    );
    const hooksPath = join(environment.root, ".githooks");
    const result = environment.runner(
        "git",
        ["config", "core.hooksPath", hooksPath],
        { cwd: environment.root, env: environment.env },
    );
    if (result.status !== 0) {
        return result.status;
    }
    environment.stdout.write(`     hooks installed at ${hooksPath}\n`);
    return 0;
}

function setupEnvFile(environment: DevSetupEnvironment): void {
    environment.stdout.write(
        "\n==> Setting up environment overrides (.env)...\n",
    );
    const envPath = join(environment.root, ".env");
    if (existsSync(envPath)) {
        environment.stdout.write(
            "     .env already exists; leaving it untouched.\n",
        );
    } else {
        const example = join(environment.root, ".env.example");
        mkdirSync(dirname(envPath), { recursive: true });
        copyFileSync(example, envPath);
        environment.stdout.write("     created .env from .env.example\n");
    }
    const entries = parseEnvFile(readFileSync(envPath, "utf8"));
    environment.stdout.write(
        `     loaded: FORMAT_ANALYZER_SEVERITY=${entries.FORMAT_ANALYZER_SEVERITY ?? "warn"}\n`,
    );
}

/**
 * Run the development-environment bootstrap.
 *
 * @param environment The repository environment.
 * @param args Optional project name or help flag.
 * @returns Exit code 0 on success, or a failure status.
 */
export function runDevSetupCli(
    environment: DevSetupEnvironment,
    args: readonly string[] = [],
): number {
    const parsed = parseDevSetupArgs(args);
    if (parsed.kind === "help") {
        environment.stdout.write(
            "Usage: ./scripts/dev-setup.sh [project-name]\n" +
                "  [project-name]  Rename the template placeholder, then set up dependencies, hooks, and .env.\n",
        );
        return 0;
    }
    if (parsed.kind === "error") {
        environment.stderr.write(`ERROR: ${parsed.message}\n`);
        return 1;
    }
    const renameStatus = applyRequestedRename(environment, parsed);
    if (renameStatus !== 0) {
        return renameStatus;
    }
    const dependencyFailure = checkDependencies(environment);
    if (dependencyFailure !== null) {
        return dependencyFailure;
    }
    const restoreStatus = restoreTools(environment);
    if (restoreStatus !== 0) {
        return restoreStatus;
    }
    ensureExecutableBits(environment);
    const hooksStatus = installHooks(environment);
    if (hooksStatus !== 0) {
        return hooksStatus;
    }
    setupEnvFile(environment);
    environment.stdout.write(
        "\n==> Dev setup complete. Run ./scripts/verify.sh to confirm the toolchain.\n",
    );
    return 0;
}

function createEnvironment(): DevSetupEnvironment {
    const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
    const env = process.env;
    return {
        root,
        env,
        runner: createCommandRunner(),
        findTool: (name) =>
            findExecutable(name, env.PATH ?? "", isExecutableFile),
        isRoot: typeof process.getuid === "function" && process.getuid() === 0,
        stdout: process.stdout,
        stderr: process.stderr,
    };
}

if (isMainModuleEntry(process.argv[1], import.meta.url)) {
    process.exitCode = runDevSetupCli(
        createEnvironment(),
        process.argv.slice(2),
    );
}
