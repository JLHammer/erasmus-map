/*
 * skyTime.ts: the moment the sky shows (the sun, the moon, the stars, day and night,
 * and the latitude the idle spin eases to). It's the real time plus an offset, the
 * sky calendar's choice (ui/SkyCalendar.tsx, skyTimeOffsetMs in mapStore), so from a
 * picked moment the sky keeps running at the normal speed. 0 is now. Only the sky reads
 * it: the activities, the news and the idle timers keep the real time.
 *
 * Dates are the browser's local time, which on the kiosk is Danish time.
 */

/**
 * Marks the sky calendar, its button and its card (ui/SkyCalendar.tsx). While it's
 * open, a touch outside it closes it without stopping the idle spin, like the one that
 * closes a dock (useTouchTracking).
 */
export const SKY_CALENDAR_ATTRIBUTE = "data-sky-calendar";

/** The time slider's step, in minutes. */
export const SKY_TIME_STEP_MINUTES = 15;

/** The last value on the time slider: 23:45. */
export const LAST_MINUTE_OF_DAY = 24 * 60 - SKY_TIME_STEP_MINUTES;

/** The moment the sky shows, `offsetMs` from the real time. */
export function skyDate(offsetMs: number, nowMs = Date.now()) {
  return new Date(nowMs + offsetMs);
}

/**
 * Closer to the real time than this counts as now. The calendar picks to the minute, so
 * a day picked and then today again lands a few seconds off the real time.
 */
const NOW_WITHIN_MS = 60_000;

/**
 * The offset that makes the sky show `date` now. Within a minute of the real time it's
 * 0: back to now, with "Now" greyed out again.
 */
export function offsetFor(date: Date, nowMs = Date.now()) {
  const offset = date.getTime() - nowMs;
  return Math.abs(offset) < NOW_WITHIN_MS ? 0 : offset;
}

/**
 * `day` at `minutes` after midnight, local time. Through setHours, so a day with a
 * change to or from summer time still gets the hour shown on the slider.
 */
export function withMinutes(day: Date, minutes: number) {
  const date = new Date(day);
  date.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
  return date;
}

/** Minutes after local midnight, rounded down to the time slider's step. */
export function minutesOfDay(date: Date) {
  const minutes = date.getHours() * 60 + date.getMinutes();
  return minutes - (minutes % SKY_TIME_STEP_MINUTES);
}

/** The same calendar day (local time). */
export function isSameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/**
 * The calendar page for a month (`month` 0–11): six weeks of seven days, Monday first
 * as in Denmark and Britain, starting with the Monday on or before the 1st. The days
 * before and after the month fill out the first and last weeks. Each day is at local
 * midnight.
 */
export function monthGrid(year: number, month: number): Date[][] {
  const first = new Date(year, month, 1);
  // getDay(): 0 is Sunday. Days back to the Monday.
  const back = (first.getDay() + 6) % 7;
  return Array.from({ length: 6 }, (_, week) =>
    Array.from({ length: 7 }, (_, day) => new Date(year, month, 1 - back + week * 7 + day)),
  );
}
