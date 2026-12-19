#!/usr/bin/env node
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { isMainModuleEntry } from "./main-module.mts";
import { createCommandRunner, type CommandRunner } from "./runner.mts";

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
                ".mutation-testing/<target>/reports/.\n",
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

function createEnvironment(): MutationEnvironment {
    const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
    return {
        root,
        targets: [
            {
                name: "Core",
                testProjectDir: join(
                    root,
                    "tests/__dotnet_template__.Core.Tests",
                ),
                configPath: join(root, "tools/mutation/stryker-core.json"),
                outputDir: join(root, ".mutation-testing/core"),
            },
            {
                name: "Adapters",
                testProjectDir: join(
                    root,
                    "tests/__dotnet_template__.Adapters.Tests",
                ),
                configPath: join(root, "tools/mutation/stryker-adapters.json"),
                outputDir: join(root, ".mutation-testing/adapters"),
            },
        ],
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
