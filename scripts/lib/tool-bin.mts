import { accessSync, constants, statSync } from "node:fs";
import { join } from "node:path";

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
        const candidate = join(directory, name);
        if (isExecutable(candidate)) {
            return candidate;
        }
    }
    return null;
}

/**
 * Check whether a real filesystem path is an executable regular file.
 *
 * @param candidate The absolute candidate path.
 * @returns True when the file exists and is executable.
 */
export function isExecutableFile(candidate: string): boolean {
    try {
        if (!statSync(candidate).isFile()) {
            return false;
        }
        accessSync(candidate, constants.X_OK);
        return true;
    } catch {
        return false;
    }
}
