#!/usr/bin/env node
import { processEnvironment } from "../adapters/env.mts";
import { fileExists, readTextFile } from "../adapters/fs.mts";
import { isMainModuleEntry } from "../adapters/main-module.mts";
import { repoRootFromModule } from "../adapters/paths.mts";
import {
    entryArgs,
    entryPath,
    setExitCode,
    writeStderr,
    writeStdout,
} from "../adapters/process.mts";
import { createCommandRunner } from "../adapters/subprocess.mts";
import {
    runDotnetFormatCli,
    SOLUTION_NAME,
    type DotnetFormatEnvironment,
} from "../core/dotnet-format.mts";
import { parseEnvFile } from "../core/env-file.mts";
import { joinPath } from "../core/paths.mts";

function createEnvironment(metaUrl: string): DotnetFormatEnvironment {
    const root = repoRootFromModule(metaUrl);
    const envPath = joinPath(root, ".env");
    const fileEnv = fileExists(envPath)
        ? parseEnvFile(readTextFile(envPath))
        : {};
    return {
        root,
        solution: SOLUTION_NAME,
        env: { ...processEnvironment(), ...fileEnv },
        runner: createCommandRunner(),
        stdout: { write: writeStdout },
        stderr: { write: writeStderr },
    };
}

if (isMainModuleEntry(entryPath(), import.meta.url)) {
    setExitCode(
        runDotnetFormatCli(createEnvironment(import.meta.url), entryArgs()),
    );
}
