#!/usr/bin/env node
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { isMainModuleEntry } from "./main-module.mts";
import { createCommandRunner, type CommandRunner } from "./runner.mts";

/** Injected environment for the mutation audit runner. */
export interface MutationEnvironment {
    /** Repository root. */
    readonly root: string;
    /** Directory containing the test project Stryker runs from. */
    readonly testProjectDir: string;
    /** Stryker configuration file path. */
    readonly configPath: string;
    /** Gitignored artefact directory for reports. */
    readonly outputDir: string;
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
 * Run the audit-only Stryker.NET mutation run.
 *
 * @param environment The repository layout, runner and streams.
 * @param args Optional extra Stryker arguments passed through.
 * @returns Exit code 0 on success, or the failing command's status.
 */
export function runMutationCli(
    environment: MutationEnvironment,
    args: readonly string[] = [],
): number {
    if (args.includes("--help") || args.includes("-h")) {
        environment.stdout.write(
            "Usage: ./tools/mutation/run.sh [-- <stryker-options>]\n" +
                "Audit-only Stryker.NET run; reports land under .mutation-testing/reports/.\n",
        );
        return 0;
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
    environment.stdout.write(
        "Running Stryker.NET mutation audit (audit-only; thresholds do not fail)...\n",
    );
    const stryker = environment.runner(
        "dotnet",
        [
            "stryker",
            "--config-file",
            environment.configPath,
            "--output",
            environment.outputDir,
            ...args,
        ],
        {
            cwd: environment.testProjectDir,
            env: { ...environment.env, StrykerMtp: "true" },
            stream: true,
        },
    );
    return stryker.status;
}

function createEnvironment(): MutationEnvironment {
    const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
    return {
        root,
        testProjectDir: join(root, "tests/__dotnet_template__.Core.Tests"),
        configPath: join(root, "tools/mutation/stryker-config.json"),
        outputDir: join(root, ".mutation-testing"),
        env: process.env,
        runner: createCommandRunner(),
        stdout: process.stdout,
        stderr: process.stderr,
    };
}

if (isMainModuleEntry(process.argv[1], import.meta.url)) {
    process.exitCode = runMutationCli(
        createEnvironment(),
        process.argv.slice(2),
    );
}
