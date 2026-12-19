/**
 * Write a chunk to the current process's standard output.
 *
 * @param chunk The text to write.
 */
export function writeStdout(chunk: string): void {
    process.stdout.write(chunk);
}

/**
 * Write a chunk to the current process's standard error.
 *
 * @param chunk The text to write.
 */
export function writeStderr(chunk: string): void {
    process.stderr.write(chunk);
}

/**
 * Return the process entry-point argument.
 *
 * @returns The script path, or undefined when absent.
 */
export function entryPath(): string | undefined {
    return process.argv[1];
}

/**
 * Return the arguments after the script path.
 *
 * @returns The command-line arguments.
 */
export function entryArgs(): readonly string[] {
    return process.argv.slice(2);
}

/**
 * Set the process exit code.
 *
 * @param code The numeric exit code.
 */
export function setExitCode(code: number): void {
    process.exitCode = code;
}

/**
 * Whether the current process runs as the root user.
 *
 * @returns True when the process user id is zero.
 */
export function isRootUser(): boolean {
    const getuid = process.getuid as () => number;
    return getuid() === 0;
}
