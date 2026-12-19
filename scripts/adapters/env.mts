/**
 * Return a copy of the current process environment.
 *
 * @returns The process environment entries as a new object.
 */
export const processEnvironment = (): NodeJS.ProcessEnv => ({
    ...process.env,
});
