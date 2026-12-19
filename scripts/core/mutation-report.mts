/** One mutant entry from a Stryker JSON report. */
export interface MutationReportMutant {
    /** Stryker mutant status such as Killed, Survived or Ignored. */
    readonly status: string;
}

/** One source file entry from a Stryker JSON report. */
export interface MutationReportFile {
    /** Mutants generated for the file. */
    readonly mutants: readonly MutationReportMutant[];
}

/** Minimal Stryker JSON report shape shared by the .NET and script audits. */
export interface MutationReport {
    /** Mutants grouped by source file path. */
    readonly files: Readonly<Record<string, MutationReportFile>>;
    /** Test files selected for the audit. */
    readonly testFiles: Readonly<Record<string, unknown>>;
}

/** Counts and score derived from one or more Stryker reports. */
export interface MutationSummary {
    /** Total mutants generated. */
    readonly created: number;
    /** Mutants skipped as ignored. */
    readonly ignored: number;
    /** Mutants actually tested. */
    readonly tested: number;
    /** Killed mutants. */
    readonly killed: number;
    /** Survived mutants. */
    readonly survived: number;
    /** Timed-out mutants. */
    readonly timeout: number;
    /** Mutants never covered by a test. */
    readonly noCoverage: number;
    /** Mutants that errored, or had any other non-result status. */
    readonly errors: number;
    /** Percentage score with two decimal places. */
    readonly score: string;
}

/** Reports fed into the baseline renderer. */
export interface MutationBaselineReports {
    /** Core .NET audit report. */
    readonly core: MutationReport;
    /** Adapters .NET audit report. */
    readonly adapters: MutationReport;
    /** Script tooling audit report. */
    readonly scripts: MutationReport;
}

interface ModuleRow {
    readonly path: string;
    readonly group: string;
    readonly name: string;
    readonly mutants: readonly MutationReportMutant[];
}

/**
 * Count mutant statuses and calculate the Stryker score.
 *
 * @param mutants The mutant entries to summarise.
 * @returns Totals and the percentage score for the mutants.
 */
function summariseMutants(
    mutants: readonly MutationReportMutant[],
): MutationSummary {
    let ignored = 0;
    let killed = 0;
    let survived = 0;
    let timeout = 0;
    let noCoverage = 0;
    let errors = 0;
    for (const mutant of mutants) {
        switch (mutant.status) {
            case "Ignored":
                ignored += 1;
                break;
            case "Killed":
                killed += 1;
                break;
            case "Survived":
                survived += 1;
                break;
            case "Timeout":
                timeout += 1;
                break;
            case "NoCoverage":
                noCoverage += 1;
                break;
            default:
                errors += 1;
        }
    }
    const created = mutants.length;
    const scored = killed + survived + timeout + noCoverage;
    const score =
        scored === 0
            ? "0.00"
            : (((killed + timeout) / scored) * 100).toFixed(2);
    return {
        created,
        ignored,
        tested: created - ignored,
        killed,
        survived,
        timeout,
        noCoverage,
        errors,
        score,
    };
}

function summariseReport(report: MutationReport): MutationSummary {
    return summariseMutants(
        Object.values(report.files).flatMap((file) => file.mutants),
    );
}

function renderTable(
    headers: readonly string[],
    alignments: readonly ("left" | "right")[],
    rows: readonly (readonly (string | number)[])[],
): string[] {
    const textRows = rows.map((row) => row.map((cell) => String(cell)));
    const widths = headers.map((header) => header.length);
    for (const row of textRows) {
        row.forEach((cell, index) => {
            if (cell.length > (widths[index] as number)) {
                widths[index] = cell.length;
            }
        });
    }
    const formatRow = (cells: readonly string[]): string =>
        `| ${cells
            .map((cell, index) => {
                const width = widths[index] as number;
                return alignments[index] === "right"
                    ? cell.padStart(width)
                    : cell.padEnd(width);
            })
            .join(" | ")} |`;
    const separators = widths.map((width, index) =>
        alignments[index] === "right"
            ? `${"-".repeat(Math.max(width - 1, 1))}:`
            : "-".repeat(Math.max(width, 1)),
    );
    return [
        formatRow(headers),
        formatRow(separators),
        ...textRows.map(formatRow),
    ];
}

function summaryCells(summary: MutationSummary): string[] {
    return [
        String(summary.created),
        String(summary.ignored),
        String(summary.tested),
        String(summary.killed),
        String(summary.survived),
        String(summary.timeout),
        String(summary.noCoverage),
        String(summary.errors),
        summary.score,
    ];
}

function moduleTableCells(label: string, summary: MutationSummary): string[] {
    return [
        label,
        summary.score,
        String(summary.killed),
        String(summary.timeout),
        String(summary.survived),
        String(summary.noCoverage),
        String(summary.errors),
    ];
}

function moduleLabel(path: string): string {
    const segments = path.split("/");
    return segments.slice(0, 2).join("/");
}

/**
 * Compare two module paths in ascending lexical order.
 *
 * @param left The left path.
 * @param right The right path.
 * @returns A negative value when left sorts first, zero when equal, positive otherwise.
 */
export function compareModulePaths(left: string, right: string): number {
    return Number(left > right) - Number(left < right);
}

function sortByPath(left: ModuleRow, right: ModuleRow): number {
    return compareModulePaths(left.path, right.path);
}

/**
 * Render the committed mutation baseline from the generated Stryker reports.
 *
 * @param reports The core, adapters and script audit reports.
 * @returns Public-safe Markdown for `tools/mutation/BASELINE.md`.
 */
export function renderMutationBaseline(
    reports: MutationBaselineReports,
): string {
    const core = summariseReport(reports.core);
    const adapters = summariseReport(reports.adapters);
    const scripts = summariseReport(reports.scripts);

    const dotnetRows = [
        ["Core", ...summaryCells(core)],
        ["Adapters", ...summaryCells(adapters)],
    ];
    const dotnetTable = renderTable(
        [
            "Target",
            "Created",
            "Ignored",
            "Tested",
            "Killed",
            "Survived",
            "Timeout",
            "No coverage",
            "Errors",
            "Score",
        ],
        [
            "left",
            "right",
            "right",
            "right",
            "right",
            "right",
            "right",
            "right",
            "right",
            "right",
        ],
        dotnetRows,
    );

    const moduleRows: ModuleRow[] = Object.entries(reports.scripts.files)
        .map(([path, file]) => {
            const group = moduleLabel(path);
            return {
                path,
                group,
                name: path.slice(group.length + 1),
                mutants: file.mutants,
            };
        })
        .sort(sortByPath);
    const groups = [...new Set(moduleRows.map((row) => row.group))].sort();
    const moduleTableRows: string[][] = [];
    for (const group of groups) {
        const groupRows = moduleRows.filter((row) => row.group === group);
        moduleTableRows.push(
            moduleTableCells(
                `\`${group}\``,
                summariseMutants(groupRows.flatMap((row) => row.mutants)),
            ),
        );
        for (const row of groupRows) {
            moduleTableRows.push(
                moduleTableCells(
                    `\`${row.name}\``,
                    summariseMutants(row.mutants),
                ),
            );
        }
    }
    const moduleTable = renderTable(
        [
            "Module",
            "Score",
            "Killed",
            "Timeout",
            "Survived",
            "No coverage",
            "Errors",
        ],
        ["left", "right", "right", "right", "right", "right", "right"],
        moduleTableRows,
    );

    return [
        "# Mutation audit baseline",
        "",
        "Generated from the Stryker JSON reports under `.mutation-testing/` by",
        "`npm --prefix tools/mutation run mutation:baseline`. Raw reports remain",
        "gitignored; compare later audits against these counts.",
        "",
        "Audit commands: `./tools/mutation/run.sh` (Stryker.NET) and",
        "`npm --prefix tools/mutation run mutation:scripts` (StrykerJS).",
        "",
        "## .NET audit",
        "",
        ...dotnetTable,
        "",
        "Ignored mutants are skipped before the test run; errors are excluded from",
        "the score.",
        "",
        "## Script audit",
        "",
        `- **Scope:** ${Object.keys(reports.scripts.files).length} source files, ${scripts.created} mutants.`,
        `- **Test selection:** ${Object.keys(reports.scripts.testFiles).length} test files.`,
        `- **Result:** ${scripts.killed} killed, ${scripts.survived} survived, ${scripts.timeout} timeout, ${scripts.noCoverage} no coverage, ${scripts.errors} runtime errors; **${scripts.score}%** total and covered score.`,
        "",
        ...moduleTable,
        "",
        "Survivors are audit follow-up, not a gate failure; triage by survivor cluster",
        "rather than relying on the aggregate score alone.",
        "",
    ].join("\n");
}
