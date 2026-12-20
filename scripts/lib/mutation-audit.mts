#!/usr/bin/env node
import { processEnvironment } from "../adapters/env.mts";
import { makeDirectory } from "../adapters/fs.mts";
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
import { runMutationAuditCli } from "../core/mutation-audit.mts";

function run(metaUrl: string): number {
    return runMutationAuditCli({
        root: repoRootFromModule(metaUrl),
        args: entryArgs(),
        env: processEnvironment(),
        runner: createCommandRunner(),
        mkdir: makeDirectory,
        stdout: { write: writeStdout },
        stderr: { write: writeStderr },
    });
}

if (isMainModuleEntry(entryPath(), import.meta.url)) {
    setExitCode(run(import.meta.url));
}
