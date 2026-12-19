#!/usr/bin/env node
import { processEnvironment } from "../adapters/env.mts";
import {
    fileExists,
    isExecutableFile,
    listDirectory,
    readTextFile,
} from "../adapters/fs.mts";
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
import { parseEnvFile } from "../core/env-file.mts";
import { joinPath } from "../core/paths.mts";
import { findExecutable } from "../core/tool-bin.mts";
import {
    runVerifyCli,
    shellFilesFor,
    type VerifyEnvironment,
} from "../core/verify.mts";

function loadEnvironment(root: string): NodeJS.ProcessEnv {
    const envPath = joinPath(root, ".env");
    const fileEnv = fileExists(envPath)
        ? parseEnvFile(readTextFile(envPath))
        : {};
    return { ...processEnvironment(), ...fileEnv };
}

function createEnvironment(metaUrl: string): VerifyEnvironment {
    const root = repoRootFromModule(metaUrl);
    const env = loadEnvironment(root);
    const scriptNames = listDirectory(joinPath(root, "scripts")).map(
        (entry) => entry.name,
    );
    const tscPath = joinPath(root, "node_modules/.bin/tsc");
    return {
        root,
        solution: "__dotnet_template__.slnx",
        env,
        runner: createCommandRunner(),
        shellFiles: shellFilesFor({
            scriptNames,
            mutationRunnerExists: fileExists(
                joinPath(root, "tools/mutation/run.sh"),
            ),
        }),
        shellcheck: findExecutable(
            "shellcheck",
            env.PATH ?? "",
            isExecutableFile,
        ),
        tsc: isExecutableFile(tscPath) ? tscPath : null,
        stdout: { write: writeStdout },
        stderr: { write: writeStderr },
    };
}

if (isMainModuleEntry(entryPath(), import.meta.url)) {
    setExitCode(runVerifyCli(createEnvironment(import.meta.url), entryArgs()));
}
