/*
 * sunTime.ts: the sun-time lines (scene/SunTime.tsx) and their hour labels
 * (scene/Labels.tsx).
 *
 * Local sun time: 12:00 where the sun is at its highest, right now. The noon line is
 * the meridian under the sun (subsolarPoint), and every 15° east of it the sun time
 * is an hour later, as the Earth turns 15° an hour. It isn't anyone's clock time, which
 * follows countries and summer time: it's the time the sun itself tells, so it has
 * nothing political in it.
 *
 * The lines are made once, as longitudes east of the noon line, and turned to the sun
 * every frame by the line shader's longitude shift (shaders/geoLine.ts), so they glide
 * with the sun and the sky calendar without being rebuilt. The sun's position includes
 * the equation of time, so the lines are true sun time, up to about 16 minutes away
 * from a plain 15° grid by UTC.
 */

import { meridianLines } from "../map/graticule";
import { subsolarPoint } from "./sun";

/** How far the Earth turns in an hour: the space between two lines. */
export const HOUR_DEG = 15;

/** The hour on the line under the sun. */
const NOON_HOUR = 12;

/**
 * Every line, as degrees east of the noon line: −165 (01:00) to 180 (midnight), noon
 * (0) included. 180 and −180 are the same line, so it's there once.
 */
export const SUN_TIME_OFFSETS: readonly number[] = Array.from(
  { length: 24 },
  (_, i) => (i - 11) * HOUR_DEG,
);

/** The longitude of the noon line at `date`: the meridian the sun is straight above. */
export function noonLongitude(date: Date) {
  return subsolarPoint(date).lng;
}

/** The sun-time hour on a line `offsetDeg` east of the noon line: 0–23. */
export function sunTimeHour(offsetDeg: number) {
  const hour = NOON_HOUR + Math.round(offsetDeg / HOUR_DEG);
  return ((hour % 24) + 24) % 24;
}

/** The faint lines: every hour but noon, which noonLine draws stronger. */
export function hourLines() {
  return meridianLines(SUN_TIME_OFFSETS.filter((offset) => offset !== 0));
}

/** The noon line, under the sun. */
export function noonLine() {
  return meridianLines([0]);
}

/**
 * An hour as the sky calendar writes a time, in the language's locale: "13.00" in
 * Danish, "13:00" in English. Formatted in UTC, so no time zone's summer time can
 * shift it.
 */
export function formatSunHour(hour: number, locale: string) {
  return new Intl.DateTimeFormat(locale, {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "UTC",
  }).format(Date.UTC(2000, 0, 1, hour));
}
