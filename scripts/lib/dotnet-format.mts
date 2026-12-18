#!/usr/bin/env node
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { envOrDefault, parseEnvFile } from "./env-file.mts";
import { isMainModuleEntry } from "./main-module.mts";
import { createCommandRunner, type CommandRunner } from "./runner.mts";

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

const SOLUTION_NAME = "__dotnet_template__.slnx";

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

function createEnvironment(): DotnetFormatEnvironment {
    const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
    const envFile = resolve(root, ".env");
    const fileEnv = existsSync(envFile)
        ? parseEnvFile(readFileSync(envFile, "utf8"))
        : {};
    return {
        root,
        solution: SOLUTION_NAME,
        env: { ...process.env, ...fileEnv },
        runner: createCommandRunner(),
        stdout: process.stdout,
        stderr: process.stderr,
    };
}

if (isMainModuleEntry(process.argv[1], import.meta.url)) {
    process.exitCode = runDotnetFormatCli(
        createEnvironment(),
        process.argv.slice(2),
    );
}
