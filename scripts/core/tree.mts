import { joinPath } from "./paths.mts";

/** One entry read from a directory, without platform-specific metadata. */
export interface DirectoryEntry {
    /** The entry name within its directory. */
    readonly name: string;
    /** Whether the entry is a directory. */
    readonly isDirectory: () => boolean;
    /** Whether the entry is a regular file. */
    readonly isFile: () => boolean;
}

/** One path in the repository tree, relative to the root. */
export interface TreeEntry {
    /** Repo-relative path using forward slashes. */
    readonly path: string;
    /** Whether the entry is a file or directory. */
    readonly kind: "file" | "directory";
}

/** List a directory's entries, supplied by an adapter. */
export type DirectoryLister = (path: string) => readonly DirectoryEntry[];

/** Options for collecting repository tree entries. */
export interface CollectTreeEntriesOptions {
    /** The absolute repository root. */
    readonly root: string;
    /** Lists one directory's entries. */
    readonly listDirectory: DirectoryLister;
    /** Directory names skipped at every depth. */
    readonly excluded: ReadonlySet<string>;
}

/**
 * Join a directory prefix and an entry name into a repo-relative path.
 *
 * @param directory The parent directory, or empty at the root.
 * @param name The entry name.
 * @returns The repo-relative path.
 */
function relativePath(directory: string, name: string): string {
    return directory === "" ? name : `${directory}/${name}`;
}

/**
 * Walk one directory and collect its entries and descendants.
 *
 * @param options The root, directory lister and excluded directory names.
 * @param directory The current repo-relative directory, or empty at the root.
 * @returns The entries in depth-first order, with directories before contents.
 */
function walkDirectory(
    options: CollectTreeEntriesOptions,
    directory: string,
): TreeEntry[] {
    const absolute =
        directory === "" ? options.root : joinPath(options.root, directory);
    const collected: TreeEntry[] = [];
    for (const entry of options.listDirectory(absolute)) {
        if (options.excluded.has(entry.name)) {
            continue;
        }
        const path = relativePath(directory, entry.name);
        if (entry.isDirectory()) {
            collected.push(
                { path, kind: "directory" },
                ...walkDirectory(options, path),
            );
            continue;
        }
        if (entry.isFile()) {
            collected.push({ path, kind: "file" });
        }
    }
    return collected;
}

/**
 * Walk a directory tree and collect repo-relative file and directory entries.
 *
 * @param options The root, directory lister and excluded directory names.
 * @returns The entries in depth-first order, with directories before contents.
 */
export function collectTreeEntries(
    options: CollectTreeEntriesOptions,
): TreeEntry[] {
    return walkDirectory(options, "");
}
