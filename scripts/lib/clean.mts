#!/usr/bin/env node
import { fileExists, listDirectory, removePath } from "../adapters/fs.mts";
import { isMainModuleEntry } from "../adapters/main-module.mts";
import { repoRootFromModule } from "../adapters/paths.mts";
import {
    entryArgs,
    entryPath,
    setExitCode,
    writeStderr,
    writeStdout,
} from "../adapters/process.mts";
import { runCleanCli, type CleanEnvironment } from "../core/clean.mts";
import { joinPath } from "../core/paths.mts";
import { collectTreeEntries } from "../core/tree.mts";

const EXCLUDED_DIRS = new Set([".git", "node_modules"]);

function createEnvironment(metaUrl: string): CleanEnvironment {
    const root = repoRootFromModule(metaUrl);
    return {
        root,
        entries: collectTreeEntries({
            root,
            listDirectory,
            excluded: EXCLUDED_DIRS,
        }),
        hasGitignore: fileExists(joinPath(root, ".gitignore")),
        remove: (path) => removePath(joinPath(root, path)),
        stdout: { write: writeStdout },
        stderr: { write: writeStderr },
    };
}

if (isMainModuleEntry(entryPath(), import.meta.url)) {
    setExitCode(runCleanCli(createEnvironment(import.meta.url), entryArgs()));
}
