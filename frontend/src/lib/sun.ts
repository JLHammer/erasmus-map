/*
 * sun.ts: where the sun is right now, for the day/night layer.
 *
 * The day/night layer darkens the side of the Earth where it's night and shows
 * city lights there. For that, the shader needs to know which point on Earth has
 * the sun directly overhead at the current time (the subsolar point). This file
 * computes it from a Date with the standard low-precision solar formulas, accurate
 * to well under a degree, which is plenty for shading. The terminator then moves
 * by itself as the clock runs.
 */

import { MathUtils, Vector3 } from "three";

import type { LatLng } from "../types/geo";
import { latLngToDirection, wrapLng } from "./geo";

const { DEG2RAD, RAD2DEG } = MathUtils;

/** Days since the J2000 epoch (2000-01-01 12:00 UTC), which the formulas below are based on. */
function daysSinceJ2000(date: Date) {
  return date.getTime() / 86_400_000 - 10_957.5;
}

/** The point on Earth where the sun is straight overhead at `date`. */
export function subsolarPoint(date: Date): LatLng {
  const d = daysSinceJ2000(date);
  const meanAnomaly = (357.529 + 0.98560028 * d) * DEG2RAD;
  const meanLongitude = 280.459 + 0.98564736 * d;
  const eclipticLongitude =
    (meanLongitude + 1.915 * Math.sin(meanAnomaly) + 0.02 * Math.sin(2 * meanAnomaly)) * DEG2RAD;
  const obliquity = (23.439 - 0.00000036 * d) * DEG2RAD;

  // The sun's position on the sky (right ascension and declination)...
  const rightAscension =
    Math.atan2(Math.cos(obliquity) * Math.sin(eclipticLongitude), Math.cos(eclipticLongitude)) *
    RAD2DEG;
  const declination = Math.asin(Math.sin(obliquity) * Math.sin(eclipticLongitude)) * RAD2DEG;

  // ...minus how far the Earth has turned (sidereal time) gives the longitude below it.
  const siderealTime = 280.46061837 + 360.98564736629 * d;
  return { lat: declination, lng: wrapLng(rightAscension - siderealTime) };
}

/**
 * Unit vector from the Earth's centre towards the sun, in the globe's coordinates.
 * In the shader, a surface point is in daylight where dot(sphereNormal, sunDirection) > 0.
 * Use the sphere normal even on the flat map, so the night side lands in the same place in both views.
 */
export function sunDirection(date: Date, target = new Vector3()) {
  const { lat, lng } = subsolarPoint(date);
  return latLngToDirection(lat, lng, target);
}
