#!/usr/bin/env node
import { processEnvironment } from "../adapters/env.mts";
import { makeDirectory } from "../adapters/fs.mts";
import { isMainModuleEntry } from "../adapters/main-module.mts";
import { repoRootFromModule } from "../adapters/paths.mts";
import {
    currentGroupId,
    currentUserId,
    entryArgs,
    entryPath,
    setExitCode,
    writeStderr,
    writeStdout,
} from "../adapters/process.mts";
import { createCommandRunner } from "../adapters/subprocess.mts";
import {
    DEFAULT_MUTATION_CONTAINER,
    DEFAULT_MUTATION_IMAGE,
    MUTATION_AUDIT_TMP,
    runMutationContainerCli,
} from "../core/mutation-container.mts";

function run(metaUrl: string): number {
    const env = processEnvironment();
    const hostTmp = env.MUTATION_AUDIT_HOST_TMP;
    if (hostTmp === undefined) {
        writeStderr(
            "MUTATION_AUDIT_HOST_TMP is required; run through tools/mutation/run-container.sh\n",
        );
        return 1;
    }
    return runMutationContainerCli({
        root: repoRootFromModule(metaUrl),
        args: entryArgs(),
        image: env.MUTATION_IMAGE ?? DEFAULT_MUTATION_IMAGE,
        name: env.MUTATION_CONTAINER ?? DEFAULT_MUTATION_CONTAINER,
        hostTmp,
        auditTmp: MUTATION_AUDIT_TMP,
        concurrency: env.MUTATION_CONCURRENCY,
        uid: currentUserId(),
        gid: currentGroupId(),
        runner: createCommandRunner(),
        mkdir: makeDirectory,
        stdout: { write: writeStdout },
        stderr: { write: writeStderr },
    });
}

if (isMainModuleEntry(entryPath(), import.meta.url)) {
    setExitCode(run(import.meta.url));
}
