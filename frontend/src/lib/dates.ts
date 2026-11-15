/*
 * dates.ts: today's date in the format Sanity stores date fields in.
 */

/**
 * The date as "YYYY-MM-DD" in the screen's own time zone, like Sanity's date fields.
 * Local, not UTC: in Denmark an activity's last day would otherwise end at 01:00 or
 * 02:00 that night instead of at midnight.
 */
export function localDate(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** True when the activity hasn't started yet, so the map labels it "Upcoming". */
export function isUpcoming(startDate: string, today = localDate()) {
  return startDate > today;
}
