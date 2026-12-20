import {
    parseDryRunNetMs,
    renderMutationBaseline,
    summariseMutation,
    type MutationReport,
} from "./mutation-report.mts";
import { joinPath } from "./paths.mts";

/** File effects shared by the audit command entry points. */
interface FileIo {
    /** Read a file as UTF-8. */
    readFile: (path: string) => string;
    /** True when a path exists. */
    exists: (path: string) => boolean;
    /** Write one error line. */
    error: (line: string) => void;
}

/** The effects the coverage command needs. */
export interface CoverageIo extends FileIo {
    /** Repository root the declared command runs from and the report paths sit under. */
    root: string;
    /** Create a directory, including parents. */
    mkdir: (path: string) => void;
    /** Copy one file. */
    copyFile: (from: string, to: string) => void;
    /** Run the declared shell command with inherited stdio and return its exit status. */
    runCommand: (command: string, cwd: string) => number;
}

/** The effects the summary and baseline commands need. */
export interface ReportIo extends FileIo {
    /** The command-line arguments after the script name. */
    argv: readonly string[];
    /** Create a directory, including parents. */
    mkdir: (path: string) => void;
    /** Write a file as UTF-8. */
    writeFile: (path: string, content: string) => void;
    /** Write one console line. */
    log: (line: string) => void;
}

function readRequiredText(
    io: FileIo,
    path: string,
    missingMessage: string,
): string | null {
    if (!io.exists(path)) {
        io.error(missingMessage);
        return null;
    }
    try {
        return io.readFile(path);
    } catch (error) {
        io.error(`Failed to read ${path}: ${String(error)}`);
        return null;
    }
}

function readReport(io: FileIo, path: string): MutationReport | null {
    const text = readRequiredText(
        io,
        path,
        `Missing mutation report ${path}; run the mutation audits first.`,
    );
    if (text === null) {
        return null;
    }
    try {
        return JSON.parse(text) as MutationReport;
    } catch (error) {
        io.error(`Invalid mutation report ${path}: ${String(error)}`);
        return null;
    }
}

function readLcov(io: FileIo, path: string): string | null {
    return readRequiredText(
        io,
        path,
        `Missing coverage report ${path}; run mutation:coverage first.`,
    );
}

/**
 * Run the coverage command declared in `.defined.json` and copy its lcov report
 * into the audit's artefact directory.
 *
 * @param io The configured root and the effects to use.
 * @returns Zero on success, one when the config or report is missing/invalid,
 * two when the config declares no coverage command, or the command's exit status.
 */
export function runCoverage(io: CoverageIo): number {
    const configPath = joinPath(io.root, ".defined.json");
    const configText = readRequiredText(
        io,
        configPath,
        `Missing .defined.json at ${configPath}`,
    );
    if (configText === null) {
        return 1;
    }
    let config: { coverage?: { node?: { command?: string } } };
    try {
        config = JSON.parse(configText) as typeof config;
    } catch (error) {
        io.error(`Invalid .defined.json at ${configPath}: ${String(error)}`);
        return 1;
    }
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
    const lcovPath = joinPath(io.root, "coverage/lcov.info");
    if (!io.exists(lcovPath)) {
        io.error(
            `Missing coverage report ${lcovPath}; the coverage command must write lcov.info.`,
        );
        return 1;
    }
    io.mkdir(joinPath(io.root, ".mutation-testing"));
    io.copyFile(lcovPath, joinPath(io.root, ".mutation-testing/lcov.info"));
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
 * @returns Zero on success, two when a required argument is missing, or one
 * when a required report is missing or malformed.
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

    const report = readReport(io, reportPath);
    if (report === null) {
        return 1;
    }
    const lcov = readLcov(io, lcovPath);
    if (lcov === null) {
        return 1;
    }
    const summary = summariseMutation({
        report,
        lcov,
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
 * @returns Zero on success, two when a required argument is missing, or one
 * when a required report is missing or malformed.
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

    const core = readReport(io, corePath);
    if (core === null) {
        return 1;
    }
    const adapters = readReport(io, adaptersPath);
    if (adapters === null) {
        return 1;
    }
    const scripts = readReport(io, scriptsPath);
    if (scripts === null) {
        return 1;
    }
    const lcov = readLcov(io, lcovPath);
    if (lcov === null) {
        return 1;
    }
    const markdown = renderMutationBaseline(
        { core, adapters, scripts },
        {
            lcov,
            dryRunNetMs: dryRunNetMs(io, logPath),
        },
    );

    io.writeFile(outPath, markdown);
    io.log(`wrote ${outPath}`);
    return 0;
}
