import type { CommandRunner } from "./command.mts";
import { joinPath } from "./paths.mts";

/** Injected effects for the full mutation audit entry point. */
export interface MutationAuditEnvironment {
    /** Repository root the audit commands run from. */
    root: string;
    /** Arguments after the script name. */
    args: readonly string[];
    /** Environment passed to child commands. */
    env: NodeJS.ProcessEnv;
    /** Command runner. */
    runner: CommandRunner;
    /** Create a directory on the host. */
    mkdir: (path: string) => void;
    /** Standard output stream. */
    stdout: { write: (chunk: string) => void };
    /** Standard error stream. */
    stderr: { write: (chunk: string) => void };
}

/**
 * The run-audit.sh usage text.
 *
 * @returns The usage message.
 */
export function mutationAuditUsage(): string {
    return "usage: tools/mutation/run-audit.sh [--force|-f] [--help|-h]\n";
}

interface AuditStep {
    readonly label: string;
    readonly command: string;
    readonly args: readonly string[];
    readonly stream: boolean;
}

/**
 * Parse the full-audit entry point's arguments.
 *
 * @param args Arguments after the script name.
 * @returns The parsed command or an error message.
 */
function parseMutationAuditArgs(
    args: readonly string[],
):
    | { kind: "help" }
    | { kind: "error"; message: string }
    | { kind: "run"; force: boolean } {
    let force = false;
    for (const arg of args) {
        if (arg === "--help" || arg === "-h") {
            return { kind: "help" };
        }
        if (arg === "--force" || arg === "-f") {
            force = true;
            continue;
        }
        return { kind: "error", message: `unknown argument: ${arg}` };
    }
    return { kind: "run", force };
}

function auditSteps(scriptAudit: string): readonly AuditStep[] {
    return [
        {
            label: "coverage",
            command: "npm",
            args: ["--prefix", "tools/mutation", "run", "mutation:coverage"],
            stream: true,
        },
        {
            label: ".NET audit",
            command: "./tools/mutation/run.sh",
            args: [],
            stream: true,
        },
        {
            label: "script audit",
            command: "bash",
            args: ["-o", "pipefail", "-c", scriptAudit],
            stream: true,
        },
        {
            label: "summary",
            command: "npm",
            args: ["--prefix", "tools/mutation", "run", "mutation:summary"],
            stream: true,
        },
        {
            label: "baseline",
            command: "npm",
            args: ["--prefix", "tools/mutation", "run", "mutation:baseline"],
            stream: true,
        },
    ];
}

/**
 * Run the full mutation audit: fresh script coverage, Stryker.NET, StrykerJS
 * with its log teed, then summary and baseline regeneration.
 *
 * @param environment The repository, arguments, runner and streams.
 * @returns Zero on success, two on a usage error, or the failed step's status.
 */
export function runMutationAuditCli(
    environment: MutationAuditEnvironment,
): number {
    const command = parseMutationAuditArgs(environment.args);
    if (command.kind === "help") {
        environment.stdout.write(mutationAuditUsage());
        return 0;
    }
    if (command.kind === "error") {
        environment.stderr.write(`${command.message}\n${mutationAuditUsage()}`);
        return 2;
    }

    environment.mkdir(joinPath(environment.root, ".mutation-testing"));
    const scriptAudit = command.force
        ? "npm --prefix tools/mutation run mutation:scripts -- --force 2>&1 | tee .mutation-testing/run.log"
        : "npm --prefix tools/mutation run mutation:scripts 2>&1 | tee .mutation-testing/run.log";
    for (const step of auditSteps(scriptAudit)) {
        const result = environment.runner(step.command, step.args, {
            cwd: environment.root,
            env: environment.env,
            stream: step.stream,
        });
        if (result.status !== 0) {
            environment.stderr.write(
                `mutation audit step failed: ${step.label} (status ${result.status})\n`,
            );
            return result.status;
        }
    }
    return 0;
}
