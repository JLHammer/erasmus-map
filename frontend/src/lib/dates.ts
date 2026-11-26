/*
 * dates.ts: today's date in the format Sanity stores date fields in.
 */

/**
 * "YYYY-MM-DD" format (matching Sanity's date fields) based on the screen's own time zone.
 */
export function localDate(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Two "YYYY-MM-DD" dates as a short range in the locale's style, e.g. "2.–20. mar. 2026"
 * in Danish. Those dates parse as UTC midnight, so they're formatted in UTC as well,
 * or a screen west of UTC would show the day before.
 */
export function formatDateRange(startDate: string, stopDate: string, locale: string) {
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).formatRange(Date.parse(startDate), Date.parse(stopDate));
}

/** True when the activity hasn't started yet, so the map labels it "Kommende" (upcoming). */
export function isUpcoming(startDate: string, today = localDate()) {
  return startDate > today;
}

/**
 * A moment (e.g. a news item's "Vises fra") as a date in the locale's style, e.g.
 * "2. november 2026" in Danish. In the screen's own time zone, as it's a real moment.
 */
export function formatDate(dateTime: string, locale: string) {
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(Date.parse(dateTime));
}
