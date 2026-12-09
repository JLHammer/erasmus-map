/*
 * clock.ts: the clock at the top centre (ui/SkyCalendar.tsx, hooks/useClock.ts). It
 * always shows the real time, never the sky's, with the day beside it, in the
 * language's locale: "14.32" and
 * "tors. d. 3. dec." in Danish, "14:32" and "Thu 3 Dec" in English.
 *
 * Dates are the browser's local time, which on the kiosk is Danish time.
 */

const MINUTE_MS = 60_000;

/**
 * Milliseconds from `nowMs` to the start of the next minute, when the clock turns over.
 * Always more than 0, so a timer set on the very turn waits for the next one.
 */
export function msToNextMinute(nowMs: number) {
  return MINUTE_MS - (((nowMs % MINUTE_MS) + MINUTE_MS) % MINUTE_MS);
}

/** The time, hours and minutes, 24-hour: "14.32" in Danish, "14:32" in English. */
export function formatClockTime(date: Date, locale: string) {
  return new Intl.DateTimeFormat(locale, {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date);
}

/**
 * Formats a date, and in Danish puts "d." before the day number, as dates are written
 * there: "tors. d. 3. dec.". Intl leaves it out, so it goes in between the parts.
 */
function formatWithDay(date: Date, locale: string, options: Intl.DateTimeFormatOptions) {
  const parts = new Intl.DateTimeFormat(locale, options).formatToParts(date);
  const danish = new Intl.Locale(locale).language === "da";
  return parts
    .map(({ type, value }) => (danish && type === "day" ? `d. ${value}` : value))
    .join("");
}

/** The day, short: "tors. d. 3. dec." in Danish, "Thu 3 Dec" in English. */
export function formatClockDate(date: Date, locale: string) {
  return formatWithDay(date, locale, { weekday: "short", day: "numeric", month: "short" });
}

/** The day in full, for screen readers: "torsdag d. 3. december". */
export function formatClockDateLong(date: Date, locale: string) {
  return formatWithDay(date, locale, { weekday: "long", day: "numeric", month: "long" });
}
