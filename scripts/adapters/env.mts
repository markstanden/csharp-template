/**
 * Return a copy of the current process environment.
 *
 * @returns The process environment entries as a new object.
 */
export function processEnvironment(): NodeJS.ProcessEnv {
    return { ...process.env };
}
