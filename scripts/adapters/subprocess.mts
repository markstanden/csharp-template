import { spawnSync } from "node:child_process";

import {
    normaliseExitStatus,
    type CommandOptions,
    type CommandResult,
    type CommandRunner,
} from "../core/command.mts";

/**
 * Build the real command runner backed by `spawnSync`.
 *
 * @returns A runner that executes commands in the real process environment.
 */
export function createCommandRunner(): CommandRunner {
    return (command, args, options: CommandOptions = {}) => {
        const result = spawnSync(command, [...args], {
            cwd: options.cwd,
            env: options.env,
            stdio: options.stream === true ? "inherit" : undefined,
            encoding: "utf8",
        });
        const status = normaliseExitStatus(result.status);
        const captured: CommandResult = {
            status,
            stdout: typeof result.stdout === "string" ? result.stdout : "",
            stderr:
                typeof result.stderr === "string"
                    ? result.stderr
                    : (result.error?.message ?? ""),
        };
        return captured;
    };
}
