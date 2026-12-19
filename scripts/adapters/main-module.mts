import { realpathSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

/**
 * Whether this module is the process entry point, resolving symlinks.
 *
 * @param entry The path from `process.argv[1]`.
 * @param metaUrl The calling module's `import.meta.url`.
 * @returns True when the module is the entry point.
 */
export function isMainModuleEntry(
    entry: string | undefined,
    metaUrl: string,
): boolean {
    if (!entry) {
        return false;
    }
    try {
        if (metaUrl === pathToFileURL(resolve(entry)).href) {
            return true;
        }
        return metaUrl === pathToFileURL(realpathSync(entry)).href;
    } catch {
        return false;
    }
}
