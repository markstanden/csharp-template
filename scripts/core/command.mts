/** One command result with captured output. */
export interface CommandResult {
    /** Process exit status, or 127 when the command could not start. */
    readonly status: number;
    /** Captured standard output (empty when streamed). */
    readonly stdout: string;
    /** Captured standard error (empty when streamed). */
    readonly stderr: string;
}

/** Options for running a child command. */
export interface CommandOptions {
    /** Working directory for the command. */
    readonly cwd?: string;
    /** Environment for the command. */
    readonly env?: NodeJS.ProcessEnv;
    /** Inherit stdio so long-running output streams live. */
    readonly stream?: boolean;
}

/** Run a command and return its status and output. */
export type CommandRunner = (
    command: string,
    args: readonly string[],
    options?: CommandOptions,
) => CommandResult;

/**
 * Normalise a child process exit status to a numeric code.
 *
 * @param status The status reported by the child process, or null when absent.
 * @returns The status, or 1 when the child did not report one.
 */
export function normaliseExitStatus(status: number | null): number {
    return status ?? 1;
}
