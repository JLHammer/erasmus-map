/*
 * sun.ts: where the sun really is at a given time, from the standard low-precision
 * formulas: the point on Earth it's straight above (for day and night on the globe)
 * and its direction in the scene (for the sun behind the globe).
 *
 * The sun's formulas are the U.S. Naval Observatory's "Approximate Solar Coordinates"
 * (https://aa.usno.navy.mil/faq/sun_approx); the sidereal time is from Jean Meeus,
 * Astronomical Algorithms (2nd ed.), eq. 12.4. Credited in the credits panel.
 */

import { MathUtils, Vector3 } from "three";

import type { LatLng } from "../../types/geo";
import type { ProjectionFrame } from "../../types/map";
import { latLngToDirection, toFrame, wrapLng } from "../map/geo";

const { DEG2RAD, RAD2DEG } = MathUtils;

/** Days since the J2000 epoch (2000-01-01 12:00 UTC), which the formulas below are based on. */
export function daysSinceJ2000(date: Date) {
  return date.getTime() / 86_400_000 - 10_957.5;
}

/** How far the Earth's axis is tilted, in degrees, `d` days since J2000: what makes the seasons. */
export function obliquityDeg(d: number) {
  return 23.439 - 0.00000036 * d;
}

/** The point on Earth where the sun is straight overhead at `date`. */
export function subsolarPoint(date: Date): LatLng {
  const d = daysSinceJ2000(date);
  const meanAnomaly = (357.529 + 0.98560028 * d) * DEG2RAD;
  const meanLongitude = 280.459 + 0.98564736 * d;
  const eclipticLongitude =
    (meanLongitude + 1.915 * Math.sin(meanAnomaly) + 0.02 * Math.sin(2 * meanAnomaly)) * DEG2RAD;
  const obliquity = obliquityDeg(d) * DEG2RAD;

  // The sun's position on the sky (right ascension and declination)...
  const rightAscension =
    Math.atan2(Math.cos(obliquity) * Math.sin(eclipticLongitude), Math.cos(eclipticLongitude)) *
    RAD2DEG;
  const declination = Math.asin(Math.sin(obliquity) * Math.sin(eclipticLongitude)) * RAD2DEG;

  // ...minus how far the Earth has turned (sidereal time) gives the longitude below it.
  return { lat: declination, lng: wrapLng(rightAscension - siderealTime(date)) };
}

/**
 * How far the Earth has turned against the stars at `date` (Greenwich mean sidereal
 * time), in degrees: the right ascension straight above longitude 0. Shared with the
 * star background (lib/sky/stars.ts), so the sun and the stars turn together.
 */
export function siderealTime(date: Date) {
  return 280.46061837 + 360.98564736629 * daysSinceJ2000(date);
}

/**
 * Unit vector from the Earth's centre towards the sun, in the globe's coordinates.
 * In the shader, a surface point is in daylight where dot(sphereNormal, sunDirection) > 0.
 * Use the sphere normal even on the flat map, so the night side lands in the same place
 * in both views.
 */
export function sunDirection(date: Date, target = new Vector3()) {
  const { lat, lng } = subsolarPoint(date);
  return latLngToDirection(lat, lng, target);
}

/**
 * The same direction in the scene's frame (see toFrame in geo.ts), for shaders that
 * work in scene positions rather than real lat/lng, like the atmosphere's halo.
 * During a view switch the frame is turned, and the sun has to turn with it.
 */
export function sunDirectionInFrame(date: Date, frame: ProjectionFrame, target = new Vector3()) {
  const sun = subsolarPoint(date);
  const { lat, lng } = toFrame(sun.lat, sun.lng, frame);
  return latLngToDirection(lat, lng, target);
}
