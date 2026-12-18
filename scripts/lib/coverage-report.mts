import { isAbsolute, relative, resolve } from "node:path";

/**
 * Rewrite coverlet's Cobertura source filenames to repo-relative paths.
 *
 * Coverlet writes `<sources><source>/</source></sources>` and filenames
 * relative to that root (`home/user/repo/src/...`), which the defined gate
 * cannot match against the tracked source selectors. Resolve each filename
 * against the report's source root and rebase it on the repository root.
 *
 * @param xml The Cobertura XML report.
 * @param cwd The repository root the paths should be relative to.
 * @returns The XML with every class `filename` rebased on `cwd`.
 */
export function normaliseCoberturaPaths(xml: string, cwd: string): string {
    const sourceRoot = firstSourceRoot(xml);
    return xml.replace(/<class\b[^>]*>/gu, (tag) =>
        tag.replace(/\bfilename="([^"]*)"/u, (_, raw: string) => {
            const fileName = decodeXml(raw);
            const absolute = absoluteSourcePath(fileName, sourceRoot, cwd);
            const repoRelative = relative(cwd, absolute).replaceAll("\\", "/");
            return `filename="${encodeXml(repoRelative)}"`;
        }),
    );
}

function firstSourceRoot(xml: string): string {
    const match = /<source>([^<]*)<\/source>/u.exec(xml);
    return match === null ? "/" : decodeXml(match[1]!);
}

function absoluteSourcePath(
    fileName: string,
    sourceRoot: string,
    cwd: string,
): string {
    const forward = fileName.replaceAll("\\", "/");
    if (forward.startsWith("file://")) {
        return resolve(forward.slice("file://".length));
    }
    if (isAbsolute(forward) || /^[A-Za-z]:\//u.test(forward)) {
        return resolve(forward);
    }
    const root = sourceRoot.startsWith("file://")
        ? sourceRoot.slice("file://".length)
        : sourceRoot;
    if (root === "" || isAbsolute(root) || /^[A-Za-z]:\//u.test(root)) {
        return resolve(root === "" ? cwd : root, forward);
    }
    return resolve(cwd, root, forward);
}

function decodeXml(value: string): string {
    return value
        .replaceAll("&quot;", '"')
        .replaceAll("&apos;", "'")
        .replaceAll("&lt;", "<")
        .replaceAll("&gt;", ">")
        .replaceAll("&amp;", "&");
}

function encodeXml(value: string): string {
    return value
        .replaceAll("&", "&amp;")
        .replaceAll('"', "&quot;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;");
}
