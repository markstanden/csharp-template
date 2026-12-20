import {
    parseDryRunNetMs,
    renderMutationBaseline,
    summariseMutation,
    type MutationReport,
} from "./mutation-report.mts";
import { joinPath } from "./paths.mts";

/** The effects the coverage command needs. */
export interface CoverageIo {
    /** Repository root the declared command runs from and the report paths sit under. */
    root: string;
    /** Read a file as UTF-8. */
    readFile: (path: string) => string;
    /** Create a directory, including parents. */
    mkdir: (path: string) => void;
    /** Copy one file. */
    copyFile: (from: string, to: string) => void;
    /** Run the declared shell command with inherited stdio and return its exit status. */
    runCommand: (command: string, cwd: string) => number;
    /** Write one error line. */
    error: (line: string) => void;
}

/** The effects the summary and baseline commands need. */
export interface ReportIo {
    /** The command-line arguments after the script name. */
    argv: readonly string[];
    /** Read a file as UTF-8. */
    readFile: (path: string) => string;
    /** True when a path exists. */
    exists: (path: string) => boolean;
    /** Create a directory, including parents. */
    mkdir: (path: string) => void;
    /** Write a file as UTF-8. */
    writeFile: (path: string, content: string) => void;
    /** Write one console line. */
    log: (line: string) => void;
    /** Write one error line. */
    error: (line: string) => void;
}

/**
 * Run the coverage command declared in `.defined.json` and copy its lcov report
 * into the audit's artefact directory.
 *
 * @param io The configured root and the effects to use.
 * @returns Zero on success, two when the config declares no coverage command,
 * or the command's non-zero exit status.
 */
export function runCoverage(io: CoverageIo): number {
    const config = JSON.parse(
        io.readFile(joinPath(io.root, ".defined.json")),
    ) as {
        coverage?: { node?: { command?: string } };
    };
    const command = config.coverage?.node?.command;
    if (command === undefined) {
        io.error("no coverage.node.command in .defined.json");
        return 2;
    }

    const status = io.runCommand(command, io.root);
    if (status !== 0) {
        io.error(`coverage command failed with status ${status}`);
        return status;
    }
    io.mkdir(joinPath(io.root, ".mutation-testing"));
    io.copyFile(
        joinPath(io.root, "coverage/lcov.info"),
        joinPath(io.root, ".mutation-testing/lcov.info"),
    );
    return 0;
}

/**
 * Read the dry-run net time from the optional run log.
 *
 * @param io The report effects and run log checker.
 * @param logPath The optional log path.
 * @returns The dry-run net time in milliseconds, or null when no log exists.
 */
function dryRunNetMs(io: ReportIo, logPath: string | undefined): number | null {
    return logPath !== undefined && io.exists(logPath)
        ? parseDryRunNetMs(io.readFile(logPath))
        : null;
}

/**
 * Summarise one script Stryker report against an lcov report and write the
 * summary markdown and survivor ledger.
 *
 * @param io The arguments and the effects to use.
 * @returns Zero on success, two when a required argument is missing.
 */
export function runSummary(io: ReportIo): number {
    const [reportPath, lcovPath, outDir, logPath] = io.argv;
    if (
        reportPath === undefined ||
        lcovPath === undefined ||
        outDir === undefined
    ) {
        io.error(
            "usage: node mutation-summary.mts <stryker.json> <lcov.info> <out-dir> [run.log]",
        );
        return 2;
    }

    const report = JSON.parse(io.readFile(reportPath)) as MutationReport;
    const summary = summariseMutation({
        report,
        lcov: io.readFile(lcovPath),
        dryRunNetMs: dryRunNetMs(io, logPath),
    });

    io.mkdir(outDir);
    io.writeFile(joinPath(outDir, "module-summary.md"), summary.markdown);
    io.writeFile(joinPath(outDir, "survivors.csv"), summary.ledger);
    for (const line of summary.console) {
        io.log(line);
    }
    return 0;
}

/**
 * Render the committed mutation baseline from the three Stryker reports, fresh
 * lcov and optional run log.
 *
 * @param io The arguments and the effects to use.
 * @returns Zero on success, two when a required argument is missing.
 */
export function runBaseline(io: ReportIo): number {
    const [corePath, adaptersPath, scriptsPath, lcovPath, outPath, logPath] =
        io.argv;
    if (
        corePath === undefined ||
        adaptersPath === undefined ||
        scriptsPath === undefined ||
        lcovPath === undefined ||
        outPath === undefined
    ) {
        io.error(
            "usage: node mutation-report.mts <core-report.json> <adapters-report.json> <scripts-report.json> <lcov.info> <out.md> [run.log]",
        );
        return 2;
    }

    const markdown = renderMutationBaseline(
        {
            core: JSON.parse(io.readFile(corePath)) as MutationReport,
            adapters: JSON.parse(io.readFile(adaptersPath)) as MutationReport,
            scripts: JSON.parse(io.readFile(scriptsPath)) as MutationReport,
        },
        {
            lcov: io.readFile(lcovPath),
            dryRunNetMs: dryRunNetMs(io, logPath),
        },
    );

    io.writeFile(outPath, markdown);
    io.log(`wrote ${outPath}`);
    return 0;
}
