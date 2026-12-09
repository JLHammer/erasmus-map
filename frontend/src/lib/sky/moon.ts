/*
 * moon.ts: where the moon really is at a given time: the point on Earth it's straight
 * above, its direction in the scene and which way its north points, for the moon
 * behind the globe (scene/effects/Moon.tsx).
 *
 * The formulas are from Jean Meeus, Astronomical Algorithms (2nd ed.), chapter 47: its
 * mean elements and the largest terms of its tables 47.A and 47.B, which keep the moon
 * within a fraction of a degree. Credited in the credits panel.
 */

import { MathUtils, Vector3 } from "three";

import type { LatLng } from "../../types/geo";
import type { ProjectionFrame } from "../../types/map";
import { AXIAL_TILT_DEG, latLngToDirection, toFrame, wrapLng } from "../map/geo";
import { skyDirectionInFrame } from "./stars";
import { daysSinceJ2000, obliquityDeg, siderealTime } from "./sun";

const { DEG2RAD, RAD2DEG } = MathUtils;

const sinDeg = (deg: number) => Math.sin(deg * DEG2RAD);
const cosDeg = (deg: number) => Math.cos(deg * DEG2RAD);

/** The point on Earth where the moon is straight overhead at `date`. */
export function sublunarPoint(date: Date): LatLng {
  const d = daysSinceJ2000(date);
  // The angles that drive the moon's path, in degrees.
  const meanLongitude = 218.316 + 13.17639648 * d;
  const elongation = 297.85 + 12.19074912 * d; // from the sun
  const sunAnomaly = 357.529 + 0.98560028 * d;
  const moonAnomaly = 134.963 + 13.06499295 * d;
  const fromNode = 93.272 + 13.22935024 * d; // from where its path crosses the sun's

  // Its position along the sun's path (the ecliptic) and above or below it...
  const longitude =
    meanLongitude +
    6.289 * sinDeg(moonAnomaly) +
    1.274 * sinDeg(2 * elongation - moonAnomaly) +
    0.658 * sinDeg(2 * elongation) +
    0.214 * sinDeg(2 * moonAnomaly) -
    0.185 * sinDeg(sunAnomaly) -
    0.114 * sinDeg(2 * fromNode);
  const latitude =
    5.128 * sinDeg(fromNode) +
    0.281 * sinDeg(moonAnomaly + fromNode) +
    0.278 * sinDeg(moonAnomaly - fromNode) +
    0.173 * sinDeg(2 * elongation - fromNode);

  // ...turned by the Earth's tilt into right ascension and declination...
  const tilt = obliquityDeg(d);
  const x = cosDeg(latitude) * cosDeg(longitude);
  const y = cosDeg(latitude) * sinDeg(longitude);
  const z = sinDeg(latitude);
  const rightAscension = Math.atan2(y * cosDeg(tilt) - z * sinDeg(tilt), x) * RAD2DEG;
  const declination = Math.asin(y * sinDeg(tilt) + z * cosDeg(tilt)) * RAD2DEG;

  // ...minus how far the Earth has turned (sidereal time) gives the longitude below it.
  return { lat: declination, lng: wrapLng(rightAscension - siderealTime(date)) };
}

/**
 * Unit vector from the Earth's centre towards the moon, in the scene's frame (see
 * sunDirectionInFrame).
 */
export function moonDirectionInFrame(date: Date, frame: ProjectionFrame, target = new Vector3()) {
  const moon = sublunarPoint(date);
  const { lat, lng } = toFrame(moon.lat, moon.lng, frame);
  return latLngToDirection(lat, lng, target);
}

/**
 * Where the moon's north points on the sky: straight up from the sun's path (the
 * ecliptic's pole), which the moon's own axis is within 2° of.
 */
const MOON_NORTH = { ra: 270, dec: 90 - AXIAL_TILT_DEG };

/** Unit vector towards the moon's north, in the scene's frame. */
export function moonNorthInFrame(date: Date, frame: ProjectionFrame, target = new Vector3()) {
  return skyDirectionInFrame(MOON_NORTH.ra, MOON_NORTH.dec, date, frame, target);
}
