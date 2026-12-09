/*
 * duration.ts: how many weeks an activity lasts, worked out from its dates.
 *
 * Used by the activity schema (to warn when an entered duration doesn't match the
 * dates) and by seed/demo.ts (to fill in durations). frontend/src/lib/content/duration.ts
 * has the same rule, for when the field is left empty. Keep the two in step.
 *
 * Plain TypeScript with no imports, so Node can run it directly from the seed script.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Days from start to stop, both included, for "YYYY-MM-DD" dates as Sanity stores them.
 * Those parse as UTC midnight, so daylight saving time can't shift the count.
 */
export function daysInclusive(startDate: string, stopDate: string) {
  return (Date.parse(stopDate) - Date.parse(startDate)) / DAY_MS + 1;
}

/** Whole weeks between two dates, rounded, at least 1. null if the dates are invalid or reversed. */
export function weeksFromDates(startDate: string, stopDate: string) {
  const days = daysInclusive(startDate, stopDate);
  if (!(days >= 1)) return null;
  return Math.max(1, Math.round(days / 7));
}
