#!/usr/bin/env node
import { processEnvironment } from "../adapters/env.mts";
import {
    chmodPath,
    copyFile,
    fileExists,
    isExecutableFile,
    listDirectory,
    makeDirectory,
    readTextFile,
    readTextIfText,
    removePath,
    renamePath,
    writeTextFile,
} from "../adapters/fs.mts";
import { isMainModuleEntry } from "../adapters/main-module.mts";
import { repoRootFromModule } from "../adapters/paths.mts";
import {
    entryArgs,
    entryPath,
    isRootUser,
    setExitCode,
    writeStderr,
    writeStdout,
} from "../adapters/process.mts";
import { createCommandRunner } from "../adapters/subprocess.mts";
import {
    runDevSetupCli,
    type DevSetupEnvironment,
    type FileSystemPort,
} from "../core/dev-setup.mts";
import { findExecutable } from "../core/tool-bin.mts";

const fs: FileSystemPort = {
    readTextFile,
    readTextIfText,
    writeTextFile,
    exists: fileExists,
    listDirectory,
    rename: renamePath,
    remove: removePath,
    chmod: chmodPath,
    makeDirectory,
    copyFile,
};

function createEnvironment(metaUrl: string): DevSetupEnvironment {
    const root = repoRootFromModule(metaUrl);
    const env = processEnvironment();
    return {
        root,
        env,
        runner: createCommandRunner(),
        findTool: (name) =>
            findExecutable(name, env.PATH ?? "", isExecutableFile),
        isRoot: isRootUser(),
        fs,
        stdout: { write: writeStdout },
        stderr: { write: writeStderr },
    };
}

if (isMainModuleEntry(entryPath(), import.meta.url)) {
    setExitCode(
        runDevSetupCli(createEnvironment(import.meta.url), entryArgs()),
    );
}
