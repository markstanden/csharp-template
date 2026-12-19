import { joinPath } from "./paths.mts";

/**
 * Find an executable on a PATH-like string.
 *
 * @param name The executable file name.
 * @param pathValue The PATH value to search.
 * @param isExecutable Predicate testing whether a candidate path is executable.
 * @returns The first matching absolute path, or null when absent.
 */
export function findExecutable(
    name: string,
    pathValue: string,
    isExecutable: (candidate: string) => boolean,
): string | null {
    for (const directory of pathValue.split(":")) {
        if (directory === "") {
            continue;
        }
        const candidate = joinPath(directory, name);
        if (isExecutable(candidate)) {
            return candidate;
        }
    }
    return null;
}
