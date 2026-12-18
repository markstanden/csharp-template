import { spawnSync } from "node:child_process";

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
 * Build the real command runner backed by `spawnSync`.
 *
 * @returns A runner that executes commands in the real process environment.
 */
export function createCommandRunner(): CommandRunner {
    return (command, args, options = {}) => {
        const result = spawnSync(command, [...args], {
            cwd: options.cwd,
            env: options.env,
            stdio: options.stream === true ? "inherit" : "pipe",
            encoding: "utf8",
        });
        const status = result.status ?? 1;
        return {
            status,
            stdout: typeof result.stdout === "string" ? result.stdout : "",
            stderr:
                typeof result.stderr === "string"
                    ? result.stderr
                    : (result.error?.message ?? ""),
        };
    };
}
