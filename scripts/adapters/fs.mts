import {
    accessSync,
    chmodSync,
    constants,
    copyFileSync,
    existsSync,
    mkdirSync,
    readdirSync,
    readFileSync,
    realpathSync,
    renameSync,
    rmSync,
    statSync,
    writeFileSync,
} from "node:fs";

import type { DirectoryEntry } from "../core/tree.mts";

/**
 * Whether a path exists on the filesystem.
 *
 * @param path The absolute path to check.
 * @returns True when the path exists.
 */
export function fileExists(path: string): boolean {
    return existsSync(path);
}

/**
 * Read a UTF-8 text file.
 *
 * @param path The absolute path to read.
 * @returns The decoded file contents.
 */
export function readTextFile(path: string): string {
    return readFileSync(path, "utf8");
}

/**
 * Read a UTF-8 text file, or return null when the file contains a zero byte
 * (a binary file).
 *
 * @param path The absolute path to read.
 * @returns The decoded text, or null for binary content.
 */
export function readTextIfText(path: string): string | null {
    const buffer = readFileSync(path);
    return buffer.includes(0) ? null : buffer.toString("utf8");
}

/**
 * Write UTF-8 text to a file.
 *
 * @param path The absolute path to write.
 * @param contents The text to write.
 */
export function writeTextFile(path: string, contents: string): void {
    writeFileSync(path, contents, "utf8");
}

/**
 * List a directory's entries.
 *
 * @param path The absolute directory path.
 * @returns The directory entries.
 */
export function listDirectory(path: string): readonly DirectoryEntry[] {
    return readdirSync(path, { withFileTypes: true });
}

/**
 * Rename or move a filesystem path.
 *
 * @param source The existing absolute path.
 * @param destination The new absolute path.
 */
export function renamePath(source: string, destination: string): void {
    renameSync(source, destination);
}

/**
 * Remove a file or directory tree, ignoring a missing path.
 *
 * @param path The absolute path to remove.
 */
export function removePath(path: string): void {
    rmSync(path, { recursive: true, force: true });
}

/**
 * Change a path's permission bits.
 *
 * @param path The absolute path to update.
 * @param mode The numeric permission mode.
 */
export function chmodPath(path: string, mode: number): void {
    chmodSync(path, mode);
}

/**
 * Create a directory and any missing parent directories.
 *
 * @param path The absolute directory path.
 */
export function makeDirectory(path: string): void {
    mkdirSync(path, { recursive: true });
}

/**
 * Copy one file to another path.
 *
 * @param source The absolute source path.
 * @param destination The absolute destination path.
 */
export function copyFile(source: string, destination: string): void {
    copyFileSync(source, destination);
}

/**
 * Resolve a path to its canonical absolute form, following symlinks.
 *
 * @param path The absolute path to resolve.
 * @returns The canonical absolute path.
 */
export function realPath(path: string): string {
    return realpathSync(path);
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
