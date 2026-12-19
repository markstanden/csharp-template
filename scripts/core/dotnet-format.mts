import type { CommandRunner } from "./command.mts";
import { envOrDefault } from "./env-file.mts";

/** The canonical template solution file name. */
export const SOLUTION_NAME = "__dotnet_template__.slnx";

/** Injected environment for the dotnet-format script. */
export interface DotnetFormatEnvironment {
    /** Repository root. */
    readonly root: string;
    /** Solution file name relative to the root. */
    readonly solution: string;
    /** Environment variables controlling verify/apply behaviour. */
    readonly env: NodeJS.ProcessEnv;
    /** Command runner. */
    readonly runner: CommandRunner;
    /** Standard output stream. */
    readonly stdout: { write: (chunk: string) => void };
    /** Standard error stream. */
    readonly stderr: { write: (chunk: string) => void };
}

function runFormat(
    environment: DotnetFormatEnvironment,
    verifyFlag: readonly string[],
): number {
    environment.stdout.write("Formatting whitespace...\n");
    const whitespace = environment.runner(
        "dotnet",
        [
            "format",
            environment.solution,
            "whitespace",
            ...verifyFlag,
            "--verbosity",
            "normal",
        ],
        { cwd: environment.root, env: environment.env, stream: true },
    );
    if (whitespace.status !== 0) {
        return whitespace.status;
    }
    environment.stdout.write("Formatting analyzers...\n");
    const analyzers = environment.runner(
        "dotnet",
        [
            "format",
            environment.solution,
            "analyzers",
            ...verifyFlag,
            "--severity",
            envOrDefault(environment.env, "FORMAT_ANALYZER_SEVERITY", "warn"),
            "--verbosity",
            "normal",
        ],
        { cwd: environment.root, env: environment.env, stream: true },
    );
    return analyzers.status;
}

/**
 * Run dotnet format in verify or apply mode.
 *
 * @param environment The repository, settings, runner and streams.
 * @param args Optional flags (`--help`).
 * @returns Exit code 0 on success, or the failing command's status.
 */
export function runDotnetFormatCli(
    environment: DotnetFormatEnvironment,
    args: readonly string[] = [],
): number {
    if (args.includes("--help") || args.includes("-h")) {
        environment.stdout.write(
            "Usage: ./scripts/dotnet-format.sh\n" +
                "Set FORMAT_APPLY=1 to apply formatting instead of verifying.\n",
        );
        return 0;
    }
    if (envOrDefault(environment.env, "FORMAT_APPLY", "0") === "1") {
        environment.stdout.write(
            "Applying dotnet format (whitespace + analyzers)...\n",
        );
        const status = runFormat(environment, []);
        if (status === 0) {
            environment.stdout.write("Format applied.\n");
        }
        return status;
    }
    environment.stdout.write(
        "Verifying dotnet format (whitespace + analyzers, no changes allowed)...\n",
    );
    const status = runFormat(environment, ["--verify-no-changes"]);
    if (status !== 0) {
        return status;
    }
    environment.stdout.write(
        "Verifying code style via build (EditorConfig errors)...\n",
    );
    const build = environment.runner(
        "dotnet",
        ["build", environment.solution, "--no-restore", "--verbosity", "quiet"],
        { cwd: environment.root, env: environment.env, stream: true },
    );
    if (build.status !== 0) {
        return build.status;
    }
    environment.stdout.write("Format verification passed.\n");
    return 0;
}
