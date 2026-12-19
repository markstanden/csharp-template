import { joinPath } from "./paths.mts";
import { compareCodeUnits } from "./ordering.mts";
import type { CommandRunner } from "./command.mts";

/** Injected environment for the verify script. */
export interface VerifyEnvironment {
    /** Repository root. */
    readonly root: string;
    /** Solution file name relative to the root. */
    readonly solution: string;
    /** Environment passed to child commands. */
    readonly env: NodeJS.ProcessEnv;
    /** Command runner. */
    readonly runner: CommandRunner;
    /** Shell scripts checked by shellcheck, relative to the root. */
    readonly shellFiles: readonly string[];
    /** Absolute shellcheck path, or null when not installed. */
    readonly shellcheck: string | null;
    /** Absolute TypeScript compiler path, or null when npm dependencies are missing. */
    readonly tsc: string | null;
    /** Standard output stream. */
    readonly stdout: { write: (chunk: string) => void };
    /** Standard error stream. */
    readonly stderr: { write: (chunk: string) => void };
}

/**
 * Build the shell-script list checked by shellcheck.
 *
 * @param options The script directory names and whether the mutation runner exists.
 * @param options.scriptNames File names in the scripts directory.
 * @param options.mutationRunnerExists Whether tools/mutation/run.sh exists.
 * @returns The repo-relative shell script paths in stable order.
 */
export function shellFilesFor(options: {
    /** File names in the scripts directory. */
    readonly scriptNames: readonly string[];
    /** Whether tools/mutation/run.sh exists. */
    readonly mutationRunnerExists: boolean;
}): string[] {
    const { scriptNames, mutationRunnerExists } = options;
    return [
        ...scriptNames
            .filter((name) => name.endsWith(".sh"))
            .sort(compareCodeUnits)
            .map((name) => `scripts/${name}`),
        ".githooks/pre-commit",
        ...(mutationRunnerExists ? ["tools/mutation/run.sh"] : []),
    ];
}

/**
 * Run the repository verification script.
 *
 * @param environment The repository, tooling and streams.
 * @param args Optional flags (`--help`).
 * @returns Exit code 0 on success, or the first failing command's status.
 */
export function runVerifyCli(
    environment: VerifyEnvironment,
    args: readonly string[] = [],
): number {
    if (args.includes("--help") || args.includes("-h")) {
        environment.stdout.write("Usage: ./scripts/verify.sh\n");
        return 0;
    }
    if (environment.shellcheck === null) {
        environment.stderr.write("shellcheck is required but not installed.\n");
        return 1;
    }
    const tsc = environment.tsc;
    if (tsc === null) {
        environment.stderr.write("TypeScript is required; run npm ci.\n");
        return 1;
    }

    const steps: { label: string; command: string; args: readonly string[] }[] =
        [
            {
                label: "Running shellcheck...\n",
                command: environment.shellcheck,
                args: [...environment.shellFiles],
            },
            {
                label: "Running script tests...\n",
                command: "node",
                args: [
                    "--test",
                    "scripts/core/*.test.mts",
                    "scripts/adapters/*.test.mts",
                ],
            },
            {
                label: "",
                command: tsc,
                args: ["--noEmit"],
            },
            {
                label: "",
                command: joinPath(environment.root, "scripts/dotnet-format.sh"),
                args: [],
            },
            {
                label: "",
                command: "dotnet",
                args: ["build", environment.solution, "--verbosity", "quiet"],
            },
            {
                label: "",
                command: "dotnet",
                args: [
                    "test",
                    "--solution",
                    environment.solution,
                    "--no-build",
                    "--verbosity",
                    "minimal",
                ],
            },
        ];

    for (const step of steps) {
        if (step.label !== "") {
            environment.stdout.write(step.label);
        }
        const result = environment.runner(step.command, step.args, {
            cwd: environment.root,
            env: environment.env,
            stream: true,
        });
        if (result.status !== 0) {
            return result.status;
        }
    }
    environment.stdout.write("All verification checks passed.\n");
    return 0;
}
