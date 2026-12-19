#!/usr/bin/env node
import { fileExists, readTextFile, writeTextFile } from "../adapters/fs.mts";
import { isMainModuleEntry } from "../adapters/main-module.mts";
import { repoRootFromModule } from "../adapters/paths.mts";
import {
    entryPath,
    setExitCode,
    writeStderr,
    writeStdout,
} from "../adapters/process.mts";
import {
    renderMutationBaseline,
    type MutationReport,
} from "../core/mutation-report.mts";
import { joinPath } from "../core/paths.mts";

const CORE_REPORT = ".mutation-testing/core/reports/mutation-report.json";
const ADAPTERS_REPORT =
    ".mutation-testing/adapters/reports/mutation-report.json";
const SCRIPTS_REPORT = ".mutation-testing/scripts-report.json";
const BASELINE_REPORT = "tools/mutation/BASELINE.md";

function readReport(root: string, relativePath: string): MutationReport {
    const path = joinPath(root, relativePath);
    if (!fileExists(path)) {
        throw new Error(
            `Missing mutation report ${relativePath}; run the mutation audits first.`,
        );
    }
    return JSON.parse(readTextFile(path)) as MutationReport;
}

function run(root: string): number {
    try {
        const markdown = renderMutationBaseline({
            core: readReport(root, CORE_REPORT),
            adapters: readReport(root, ADAPTERS_REPORT),
            scripts: readReport(root, SCRIPTS_REPORT),
        });
        writeTextFile(joinPath(root, BASELINE_REPORT), markdown);
        writeStdout(`wrote ${BASELINE_REPORT}\n`);
        return 0;
    } catch (error) {
        writeStderr(
            `${error instanceof Error ? error.message : String(error)}\n`,
        );
        return 1;
    }
}

if (isMainModuleEntry(entryPath(), import.meta.url)) {
    setExitCode(run(repoRootFromModule(import.meta.url)));
}
