import type { CommandRunner } from "./command.mts";
import { parseEnvFile } from "./env-file.mts";
import { joinPath } from "./paths.mts";
import {
    collectTreeEntries,
    type DirectoryEntry,
    type TreeEntry,
} from "./tree.mts";

/** The canonical template placeholder. */
export const PLACEHOLDER = "__dotnet_template__";

const SELF_PATH = "scripts/core/dev-setup.mts";
const STALE_ARTIFACT_DIRS = new Set([
    "bin",
    "obj",
    "TestResults",
    "TestResult",
    "CodeCoverage",
    ".mutation-testing",
]);
const RENAME_EXCLUDED_DIRS = new Set([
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
const ARTIFACT_WALK_EXCLUDED_DIRS = new Set([".git", "node_modules"]);

/** Filesystem operations injected into dev-setup. */
export interface FileSystemPort {
    /** Read UTF-8 text from a file. */
    readonly readTextFile: (path: string) => string;
    /** Read text, or null when the file contains a zero byte. */
    readonly readTextIfText: (path: string) => string | null;
    /** Write UTF-8 text to a file. */
    readonly writeTextFile: (path: string, contents: string) => void;
    /** Whether a path exists. */
    readonly exists: (path: string) => boolean;
    /** List a directory's entries. */
    readonly listDirectory: (path: string) => readonly DirectoryEntry[];
    /** Rename or move a path. */
    readonly rename: (source: string, destination: string) => void;
    /** Remove a file or directory tree. */
    readonly remove: (path: string) => void;
    /** Change permission bits. */
    readonly chmod: (path: string, mode: number) => void;
    /** Create a directory and missing parents. */
    readonly makeDirectory: (path: string) => void;
    /** Copy one file to another path. */
    readonly copyFile: (source: string, destination: string) => void;
}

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
    /** Injected filesystem operations. */
    readonly fs: FileSystemPort;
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
        const trimmed = rawLine.replaceAll("\r", "").trim();
        if (trimmed === "<!-- template-placeholder-only:start -->") {
            skipping = true;
            continue;
        }
        if (skipping && trimmed === "<!-- template-placeholder-only:end -->") {
            skipping = false;
            continue;
        }
        if (!skipping) {
            kept.push(rawLine);
        }
    }
    return kept.join("\n");
}

interface RepositoryFiles {
    readonly files: string[];
    readonly dirs: string[];
}

function walkRepository(
    environment: DevSetupEnvironment,
    excluded: ReadonlySet<string>,
): RepositoryFiles {
    const entries = collectTreeEntries({
        root: environment.root,
        listDirectory: environment.fs.listDirectory,
        excluded,
    });
    const files: string[] = [];
    const dirs: string[] = [];
    for (const entry of entries) {
        if (entry.kind === "file") {
            files.push(entry.path);
        } else {
            dirs.push(entry.path);
        }
    }
    return { files, dirs };
}

function placeholderRemains(environment: DevSetupEnvironment): boolean {
    const { files } = walkRepository(environment, RENAME_EXCLUDED_DIRS);
    return files.some((file) => {
        if (file === SELF_PATH) {
            return false;
        }
        if (file.split("/").some((segment) => segment.includes(PLACEHOLDER))) {
            return true;
        }
        const text = environment.fs.readTextIfText(
            joinPath(environment.root, file),
        );
        return text !== null && text.includes(PLACEHOLDER);
    });
}

function renamePath(
    environment: DevSetupEnvironment,
    relativePath: string,
    name: string,
): void {
    const separator = relativePath.lastIndexOf("/");
    const directory = separator === -1 ? "" : relativePath.slice(0, separator);
    const base =
        separator === -1 ? relativePath : relativePath.slice(separator + 1);
    const nextBase = base.replaceAll(PLACEHOLDER, name);
    if (nextBase === base) {
        return;
    }
    const nextPath = directory === "" ? nextBase : `${directory}/${nextBase}`;
    environment.fs.rename(
        joinPath(environment.root, relativePath),
        joinPath(environment.root, nextPath),
    );
}

function pathDepth(path: string): number {
    return path.split("/").length;
}

function renameRepositoryPaths(
    environment: DevSetupEnvironment,
    name: string,
): void {
    const initial = walkRepository(environment, RENAME_EXCLUDED_DIRS);
    for (const file of initial.files) {
        renamePath(environment, file, name);
    }
    const directories = [...initial.dirs].sort(
        (left, right) => pathDepth(right) - pathDepth(left),
    );
    for (const directory of directories) {
        renamePath(environment, directory, name);
    }
}

function replacePlaceholderInContents(
    environment: DevSetupEnvironment,
    name: string,
): void {
    const { files } = walkRepository(environment, RENAME_EXCLUDED_DIRS);
    for (const file of files) {
        if (file === SELF_PATH) {
            continue;
        }
        const absolute = joinPath(environment.root, file);
        const text = environment.fs.readTextIfText(absolute);
        if (text === null || !text.includes(PLACEHOLDER)) {
            continue;
        }
        const updated = stripTemplateOnlyBlocks(
            text.replaceAll(PLACEHOLDER, name),
        );
        environment.fs.writeTextFile(absolute, updated);
    }
}

function removeReadmeTemplateSection(environment: DevSetupEnvironment): void {
    const readmePath = joinPath(environment.root, "README.md");
    if (!environment.fs.exists(readmePath)) {
        return;
    }
    environment.fs.writeTextFile(
        readmePath,
        stripTemplateReadmeSection(environment.fs.readTextFile(readmePath)),
    );
}

function baseName(path: string): string {
    return path.slice(path.lastIndexOf("/") + 1);
}

function selectStaleArtifactDirs(entries: readonly TreeEntry[]): string[] {
    const stale = entries
        .filter(
            (entry) =>
                entry.kind === "directory" &&
                STALE_ARTIFACT_DIRS.has(baseName(entry.path)),
        )
        .map((entry) => entry.path);
    const pruned = stale.filter(
        (path) =>
            !stale.some(
                (other) => other !== path && path.startsWith(`${other}/`),
            ),
    );
    return pruned;
}

function removeStaleArtifacts(environment: DevSetupEnvironment): void {
    const entries = collectTreeEntries({
        root: environment.root,
        listDirectory: environment.fs.listDirectory,
        excluded: ARTIFACT_WALK_EXCLUDED_DIRS,
    });
    for (const directory of selectStaleArtifactDirs(entries)) {
        environment.fs.remove(joinPath(environment.root, directory));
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
    if (!placeholderRemains(environment)) {
        environment.stderr.write(
            `WARN: Placeholder '${PLACEHOLDER}' was not found; nothing to rename.\n`,
        );
        return 0;
    }
    environment.stdout.write(
        `\n==> Renaming placeholder '${PLACEHOLDER}' to '${name}'...\n`,
    );
    renameRepositoryPaths(environment, name);
    replacePlaceholderInContents(environment, name);
    removeReadmeTemplateSection(environment);
    removeStaleArtifacts(environment);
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
    projectName: string | undefined,
): number {
    if (projectName !== undefined) {
        return renameProject(environment, projectName);
    }
    if (placeholderRemains(environment)) {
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

function checkNpm(environment: DevSetupEnvironment): number | null {
    if (environment.findTool("npm") === null) {
        environment.stderr.write(
            "ERROR: npm is required to install Node dev dependencies. " +
                "Install it with Node.js 26+ and re-run this script.\n",
        );
        return 1;
    }
    environment.stdout.write("ok   npm\n");
    return null;
}

function warnStaleDotnetRoot(environment: DevSetupEnvironment): void {
    const dotnetRoot = environment.env.DOTNET_ROOT;
    if (dotnetRoot === undefined || dotnetRoot === "") {
        return;
    }
    if (
        environment.fs.exists(
            joinPath(dotnetRoot, "shared/Microsoft.NETCore.App"),
        )
    ) {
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
    const npmStatus = checkNpm(environment);
    if (npmStatus !== null) {
        return npmStatus;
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

function installNodeDependencies(environment: DevSetupEnvironment): number {
    environment.stdout.write(
        "\n==> Installing Node dev dependencies (npm ci)...\n",
    );
    return environment.runner("npm", ["ci", "--no-audit", "--no-fund"], {
        cwd: environment.root,
        env: environment.env,
        stream: true,
    }).status;
}

function ensureExecutableBits(environment: DevSetupEnvironment): void {
    const scriptsDir = joinPath(environment.root, "scripts");
    for (const entry of environment.fs.listDirectory(scriptsDir)) {
        if (entry.name.endsWith(".sh")) {
            environment.fs.chmod(joinPath(scriptsDir, entry.name), 0o755);
        }
    }
    const hook = joinPath(environment.root, ".githooks/pre-commit");
    if (environment.fs.exists(hook)) {
        environment.fs.chmod(hook, 0o755);
    }
    const mutationRunner = joinPath(environment.root, "tools/mutation/run.sh");
    if (environment.fs.exists(mutationRunner)) {
        environment.fs.chmod(mutationRunner, 0o755);
    }
}

function installHooks(environment: DevSetupEnvironment): number {
    environment.stdout.write(
        "\n==> Installing git hooks (core.hooksPath)...\n",
    );
    const hooksPath = joinPath(environment.root, ".githooks");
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
    const envPath = joinPath(environment.root, ".env");
    if (environment.fs.exists(envPath)) {
        environment.stdout.write(
            "     .env already exists; leaving it untouched.\n",
        );
    } else {
        const example = joinPath(environment.root, ".env.example");
        environment.fs.makeDirectory(environment.root);
        environment.fs.copyFile(example, envPath);
        environment.stdout.write("     created .env from .env.example\n");
    }
    const entries = parseEnvFile(environment.fs.readTextFile(envPath));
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
    const renameStatus = applyRequestedRename(environment, parsed.projectName);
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
    const nodeStatus = installNodeDependencies(environment);
    if (nodeStatus !== 0) {
        return nodeStatus;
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
