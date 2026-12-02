/*
 * duration.ts: how many weeks an activity lasts.
 *
 * An activity's durationInWeeks is optional in Sanity. When it's filled in, it wins:
 * the office may mean something the dates don't show, such as 4 weeks of placement
 * spread over 5 weeks. When it's empty, the duration is calculated from the dates.
 *
 * studio/lib/duration.ts has the same rule, which Studio uses to warn when an
 * entered duration doesn't match the dates. Keep the two in step.
 */

/** The fields activityDurationInWeeks reads: the dates and the optional entered duration. */
export interface ActivityDates {
  startDate: string;
  stopDate: string;
  durationInWeeks?: number | null;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Days from start to stop, both included, for "YYYY-MM-DD" dates as Sanity stores them.
 * Those parse as UTC midnight, so daylight saving time can't shift the count.
 */
export function daysInclusive(startDate: string, stopDate: string) {
  return (Date.parse(stopDate) - Date.parse(startDate)) / DAY_MS + 1;
}

/**
 * Whole weeks between two dates, rounded, at least 1. null if the dates are invalid or
 * reversed.
 */
export function weeksFromDates(startDate: string, stopDate: string) {
  const days = daysInclusive(startDate, stopDate);
  if (!(days >= 1)) return null;
  return Math.max(1, Math.round(days / 7));
}

/** The activity's duration in weeks: the entered value, or else calculated from the dates. */
export function activityDurationInWeeks({ startDate, stopDate, durationInWeeks }: ActivityDates) {
  return durationInWeeks ?? weeksFromDates(startDate, stopDate);
}
