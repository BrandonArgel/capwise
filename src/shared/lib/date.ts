/**
 * Returns true when a selected day (29, 30, or 31) may adjust in shorter months.
 */
export function isEndOfMonthAdjustableDay(
  dayOfMonth: number | null | undefined,
): boolean {
  return typeof dayOfMonth === "number" && dayOfMonth >= 29 && dayOfMonth <= 31;
}
