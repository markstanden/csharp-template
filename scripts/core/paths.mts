/**
 * Join a repository root and a relative path with a forward slash.
 *
 * @param root The absolute repository root.
 * @param relativePath The repository-relative path.
 * @returns The joined path with any trailing root separator normalised.
 */
export function joinPath(root: string, relativePath: string): string {
    let end = root.length;
    while (end > 0 && root.charAt(end - 1) === "/") {
        end -= 1;
    }
    return `${root.slice(0, end)}/${relativePath}`;
}
