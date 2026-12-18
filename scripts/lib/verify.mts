#!/usr/bin/env node
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { parseEnvFile } from "./env-file.mts";
import { isMainModuleEntry } from "./main-module.mts";
import { createCommandRunner, type CommandRunner } from "./runner.mts";
import { findExecutable, isExecutableFile } from "./tool-bin.mts";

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
    /** Standard output stream. */
    readonly stdout: { write: (chunk: string) => void };
    /** Standard error stream. */
    readonly stderr: { write: (chunk: string) => void };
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
                args: ["--test", "scripts/lib/*.test.mts"],
            },
            {
                label: "",
                command: join(environment.root, "scripts/dotnet-format.sh"),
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
                    environment.solution,
                    "--no-build",
                    "--verbosity",
                    "minimal",
                ],
            },
            {
                label: "",
                command: join(
                    environment.root,
                    "scripts/normalise-coverage.sh",
                ),
                args: [],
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

function createEnvironment(): VerifyEnvironment {
    const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
    const envFile = join(root, ".env");
    const fileEnv = existsSync(envFile)
        ? parseEnvFile(readFileSync(envFile, "utf8"))
        : {};
    const env = { ...process.env, ...fileEnv };
    const shellFiles = [
        ...readdirSync(join(root, "scripts"))
            .filter((name) => name.endsWith(".sh"))
            .sort()
            .map((name) => `scripts/${name}`),
        ".githooks/pre-commit",
        ...["tools/mutation/run.sh"].filter((file) =>
            existsSync(join(root, ...file.split("/"))),
        ),
    ];
    return {
        root,
        solution: "__dotnet_template__.slnx",
        env,
        runner: createCommandRunner(),
        shellFiles,
        shellcheck: findExecutable(
            "shellcheck",
            env.PATH ?? "",
            isExecutableFile,
        ),
        stdout: process.stdout,
        stderr: process.stderr,
    };
}

if (isMainModuleEntry(process.argv[1], import.meta.url)) {
    process.exitCode = runVerifyCli(createEnvironment(), process.argv.slice(2));
}
