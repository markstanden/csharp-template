/**
 * Compare two strings by UTF-16 code unit, independent of the host locale.
 *
 * @param left The left string.
 * @param right The right string.
 * @returns A negative value when left sorts first, zero when equal, positive otherwise.
 */
export function compareCodeUnits(left: string, right: string): number {
    return Number(left > right) - Number(left < right);
}
