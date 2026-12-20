#!/usr/bin/env node
import {
    fileExists,
    makeDirectory,
    readTextFile,
    writeTextFile,
} from "../adapters/fs.mts";
import { isMainModuleEntry } from "../adapters/main-module.mts";
import {
    entryArgs,
    entryPath,
    setExitCode,
    writeStderr,
    writeStdout,
} from "../adapters/process.mts";
import { runBaseline } from "../core/mutation-commands.mts";

if (isMainModuleEntry(entryPath(), import.meta.url)) {
    setExitCode(
        runBaseline({
            argv: entryArgs(),
            readFile: readTextFile,
            exists: fileExists,
            mkdir: makeDirectory,
            writeFile: writeTextFile,
            log: (line) => writeStdout(`${line}\n`),
            error: (line) => writeStderr(`${line}\n`),
        }),
    );
}
