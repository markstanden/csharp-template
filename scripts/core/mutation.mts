import type { CommandRunner } from "./command.mts";
import {
    DEFAULT_MUTATION_CONCURRENCY,
    parseMutationConcurrency,
} from "./mutation-concurrency.mts";

/** One production project's audit-only Stryker.NET target. */
export interface MutationTarget {
    /** Short label shown in the progress output. */
    readonly name: string;
    /** Directory containing the test project Stryker runs from. */
    readonly testProjectDir: string;
    /** Stryker configuration file path for this target. */
    readonly configPath: string;
    /** Gitignored artefact directory for this target's reports. */
    readonly outputDir: string;
}

/** Injected environment for the mutation audit runner. */
export interface MutationEnvironment {
    /** Repository root. */
    readonly root: string;
    /** The production projects audited, in order. */
    readonly targets: readonly MutationTarget[];
    /** Environment passed to the commands. */
    readonly env: NodeJS.ProcessEnv;
    /** Command runner. */
    readonly runner: CommandRunner;
    /** Standard output stream. */
    readonly stdout: { write: (chunk: string) => void };
    /** Standard error stream. */
    readonly stderr: { write: (chunk: string) => void };
}

/**
 * Run the audit-only Stryker.NET mutation runs.
 *
 * @param environment The repository layout, targets, runner and streams.
 * @param args Optional extra Stryker arguments passed through to every target.
 * @returns Exit code 0 on success, or the first failing command's status.
 */
export function runMutationCli(
    environment: MutationEnvironment,
    args: readonly string[] = [],
): number {
    if (args.includes("--help") || args.includes("-h")) {
        environment.stdout.write(
            "Usage: ./tools/mutation/run.sh [-- <stryker-options>]\n" +
                "Audit-only Stryker.NET runs; reports land under " +
                ".mutation-testing/<target>/reports/.\n" +
                `MUTATION_CONCURRENCY sets Stryker workers (default ${DEFAULT_MUTATION_CONCURRENCY}); an invalid value exits 2.\n`,
        );
        return 0;
    }
    const concurrency = parseMutationConcurrency(
        environment.env.MUTATION_CONCURRENCY,
    );
    if (concurrency.kind === "error") {
        environment.stderr.write(`${concurrency.message}\n`);
        return 2;
    }
    environment.stdout.write("Restoring local .NET tools...\n");
    const restore = environment.runner("dotnet", ["tool", "restore"], {
        cwd: environment.root,
        env: environment.env,
        stream: true,
    });
    if (restore.status !== 0) {
        environment.stderr.write(
            "Mutation run aborted: dotnet tool restore failed.\n",
        );
        return restore.status;
    }
    for (const target of environment.targets) {
        environment.stdout.write(
            `Running ${target.name} Stryker.NET mutation audit ` +
                "(audit-only; thresholds do not fail)...\n",
        );
        const stryker = environment.runner(
            "dotnet",
            [
                "stryker",
                "--config-file",
                target.configPath,
                "--output",
                target.outputDir,
                "--concurrency",
                String(concurrency.concurrency),
                ...args,
            ],
            {
                cwd: target.testProjectDir,
                env: environment.env,
                stream: true,
            },
        );
        if (stryker.status !== 0) {
            return stryker.status;
        }
    }
    return 0;
}
