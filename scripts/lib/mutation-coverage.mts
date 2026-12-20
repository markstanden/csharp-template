#!/usr/bin/env node
import {
    copyFile,
    fileExists,
    makeDirectory,
    readTextFile,
} from "../adapters/fs.mts";
import { isMainModuleEntry } from "../adapters/main-module.mts";
import { repoRootFromModule } from "../adapters/paths.mts";
import { entryPath, setExitCode, writeStderr } from "../adapters/process.mts";
import { createCommandRunner } from "../adapters/subprocess.mts";
import { runCoverage } from "../core/mutation-commands.mts";

const runner = createCommandRunner();

function run(): number {
    return runCoverage({
        root: repoRootFromModule(import.meta.url),
        readFile: readTextFile,
        exists: fileExists,
        mkdir: makeDirectory,
        copyFile,
        runCommand: (command, cwd) =>
            runner("/bin/sh", ["-c", command], {
                cwd,
                stream: true,
            }).status,
        error: (line) => writeStderr(`${line}\n`),
    });
}

if (isMainModuleEntry(entryPath(), import.meta.url)) {
    setExitCode(run());
}
