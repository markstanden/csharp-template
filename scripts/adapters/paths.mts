import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Resolve the repository root from a module URL under `scripts/`.
 *
 * @param metaUrl The module's `import.meta.url`.
 * @returns The absolute repository root path.
 */
export function repoRootFromModule(metaUrl: string): string {
    return resolve(dirname(fileURLToPath(metaUrl)), "../..");
}
