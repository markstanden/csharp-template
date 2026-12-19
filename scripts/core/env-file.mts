/**
 * Unquote a dotenv value wrapped in matching single or double quotes.
 *
 * @param value The trimmed raw value.
 * @returns The value without surrounding quotes.
 */
function unquote(value: string): string {
    if (value.length >= 2 && value.startsWith('"') && value.endsWith('"')) {
        return value.slice(1, -1);
    }
    if (value.length >= 2 && value.startsWith("'") && value.endsWith("'")) {
        return value.slice(1, -1);
    }
    return value;
}

function parseEnvLine(rawLine: string): [string, string] | null {
    const line = rawLine.trim();
    if (line === "" || line.startsWith("#")) {
        return null;
    }
    const separator = line.indexOf("=");
    if (separator <= 0) {
        return null;
    }
    return [
        line.slice(0, separator).trim(),
        unquote(line.slice(separator + 1).trim()),
    ];
}

/**
 * Parse a dotenv-style file into key/value entries.
 *
 * Blank lines and lines whose first non-space character is `#` are ignored.
 * Surrounding single or double quotes are removed from values.
 *
 * @param text The file contents.
 * @returns The parsed entries in file order.
 */
export function parseEnvFile(text: string): Record<string, string> {
    const entries: Record<string, string> = {};
    for (const rawLine of text.split(/\r?\n/u)) {
        const parsed = parseEnvLine(rawLine);
        if (parsed !== null) {
            entries[parsed[0]] = parsed[1];
        }
    }
    return entries;
}

/**
 * Return the value of an environment key, falling back to a default.
 *
 * @param env The environment map.
 * @param key The key to look up.
 * @param fallback The value used when the key is unset or empty.
 * @returns The resolved value.
 */
export function envOrDefault(
    env: NodeJS.ProcessEnv,
    key: string,
    fallback: string,
): string {
    const value = env[key];
    return value === undefined || value === "" ? fallback : value;
}
