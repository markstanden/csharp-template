import type { TreeEntry } from "./tree.mts";

export type { TreeEntry } from "./tree.mts";

/** Injected filesystem and streams for the clean script. */
export interface CleanEnvironment {
    /** Repository root. */
    readonly root: string;
    /** All tree entries below the root, excluding `.git`. */
    readonly entries: readonly TreeEntry[];
    /** Whether the root has a `.gitignore` file. */
    readonly hasGitignore: boolean;
    /** Remove a repo-relative path recursively. */
    readonly remove: (path: string) => void;
    /** Standard output stream. */
    readonly stdout: { write: (chunk: string) => void };
    /** Standard error stream. */
    readonly stderr: { write: (chunk: string) => void };
}

const ARTIFACT_DIRS = new Set([
    "bin",
    "obj",
    "TestResults",
    "TestResult",
    "CodeCoverage",
    ".mutation-testing",
    "coverage",
]);

const ARTIFACT_FILE_SUFFIXES = [".tmp", ".bak", ".binlog"];

function baseName(path: string): string {
    return path.slice(path.lastIndexOf("/") + 1);
}

function isArtifactDirectory(entry: TreeEntry): boolean {
    return (
        entry.kind === "directory" && ARTIFACT_DIRS.has(baseName(entry.path))
    );
}

function isArtifactFile(entry: TreeEntry): boolean {
    if (entry.kind !== "file") {
        return false;
    }
    const name = baseName(entry.path);
    return (
        ARTIFACT_FILE_SUFFIXES.some((suffix) => name.endsWith(suffix)) ||
        name === "TestResult.xml" ||
        /^nunit-.*\.xml$/u.test(name)
    );
}

/**
 * Select the artifact paths to remove, pruning anything inside an artifact dir.
 *
 * @param entries The repository tree entries.
 * @returns Repo-relative artifact paths in stable order.
 */
export function selectCleanTargets(entries: readonly TreeEntry[]): string[] {
    const selected = entries
        .filter((entry) => isArtifactDirectory(entry) || isArtifactFile(entry))
        .map((entry) => entry.path);
    const pruned = selected.filter(
        (path) =>
            !selected.some(
                (other) => other !== path && path.startsWith(`${other}/`),
            ),
    );
    return pruned.sort((left, right) => left.localeCompare(right));
}

type CleanArgs =
    | { readonly kind: "help" }
    | { readonly kind: "error"; readonly message: string }
    | { readonly kind: "run"; readonly dryRun: boolean };

function parseCleanArgs(args: readonly string[]): CleanArgs {
    if (args.includes("--help") || args.includes("-h")) {
        return { kind: "help" };
    }
    if (args.length === 0) {
        return { kind: "run", dryRun: false };
    }
    if (args.length === 1 && args[0] === "--dry-run") {
        return { kind: "run", dryRun: true };
    }
    return {
        kind: "error",
        message: `ERROR: unknown argument '${args.join(" ")}'. Usage: ./scripts/clean.sh [--dry-run]\n`,
    };
}

function reportTarget(environment: CleanEnvironment, target: string): void {
    environment.stdout.write(`removing ${target}\n`);
    environment.remove(target);
}

/**
 * Run the clean script.
 *
 * @param environment The repository tree, removal hook and streams.
 * @param args Optional flags (`--help`, `--dry-run`).
 * @returns Exit code 0 on success, 1 on a usage or repository error.
 */
export function runCleanCli(
    environment: CleanEnvironment,
    args: readonly string[] = [],
): number {
    const parsed = parseCleanArgs(args);
    if (parsed.kind === "help") {
        environment.stdout.write("Usage: ./scripts/clean.sh [--dry-run]\n");
        return 0;
    }
    if (parsed.kind === "error") {
        environment.stderr.write(parsed.message);
        return 1;
    }
    if (!environment.hasGitignore) {
        environment.stderr.write(
            "ERROR: clean.sh must live in the repository's scripts/ directory.\n",
        );
        return 1;
    }

    const targets = selectCleanTargets(environment.entries);
    if (targets.length === 0) {
        environment.stdout.write("==> Nothing to clean.\n");
        return 0;
    }
    if (parsed.dryRun) {
        for (const target of targets) {
            environment.stdout.write(`would remove ${target}\n`);
        }
        environment.stdout.write(
            "==> Dry run complete; nothing was removed.\n",
        );
        return 0;
    }
    for (const target of targets) {
        reportTarget(environment, target);
    }
    environment.stdout.write(
        "==> Clean complete. Run ./scripts/verify.sh for a full clean build.\n",
    );
    return 0;
}
