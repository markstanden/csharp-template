#!/usr/bin/env node
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

import { normaliseCoberturaPaths } from "./coverage-report.mts";
import { isMainModuleEntry } from "./main-module.mts";

/** Injected filesystem and output streams for the coverage report CLI. */
export interface CoverageReportEnvironment {
    /** Repository root used to resolve report paths. */
    readonly cwd: string;
    /** Read a text file or throw when it is missing. */
    readonly readText: (path: string) => string;
    /** Write a text file in place. */
    readonly writeText: (path: string, content: string) => void;
    /** Standard output stream. */
    readonly stdout: { write: (chunk: string) => void };
    /** Standard error stream. */
    readonly stderr: { write: (chunk: string) => void };
}

/**
 * Normalise a Cobertura report's filenames in place.
 *
 * @param environment The working directory, file access and output streams.
 * @param args Optional report path; defaults to `TestResults/coverage.cobertura.xml`.
 * @returns Exit code 0 on success, 1 when the report is missing or unreadable.
 */
export function runCoverageReportCli(
    environment: CoverageReportEnvironment,
    args: readonly string[] = [],
): number {
    if (args.includes("--help") || args.includes("-h")) {
        environment.stdout.write(
            "Usage: normalise-coverage.sh [cobertura-report]\n",
        );
        return 0;
    }
    const reportPath = resolve(
        environment.cwd,
        args[0] ?? "TestResults/coverage.cobertura.xml",
    );
    let xml: string;
    try {
        xml = environment.readText(reportPath);
    } catch {
        environment.stderr.write(
            `coverage-report: missing report at ${reportPath}\n`,
        );
        return 1;
    }
    try {
        environment.writeText(
            reportPath,
            normaliseCoberturaPaths(xml, environment.cwd),
        );
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        environment.stderr.write(`coverage-report: ${message}\n`);
        return 1;
    }
    environment.stdout.write(`Updated ${reportPath}\n`);
    return 0;
}

function createEnvironment(): CoverageReportEnvironment {
    return {
        cwd: process.cwd(),
        readText: (path) => readFileSync(path, "utf8"),
        writeText: (path, content) => writeFileSync(path, content, "utf8"),
        stdout: process.stdout,
        stderr: process.stderr,
    };
}

if (isMainModuleEntry(process.argv[1], import.meta.url)) {
    process.exitCode = runCoverageReportCli(
        createEnvironment(),
        process.argv.slice(2),
    );
}
