/*
 * graticule.ts: the latitude and longitude lines, made in code rather than loaded
 * from a file.
 *
 * Both functions return GeoJSON-shaped lines, the same as the coastline and border
 * files, so geoLineSegments cuts them into short steps that hug the globe and the
 * line shader unfolds them with the map (see scene/Graticule.tsx).
 *
 * - graticuleLines: the even grid, e.g. every 15°.
 * - specialLines: the equator, the tropics, the polar circles and the prime meridian.
 * - zoneBorderLines: the tropics and the polar circles, where the climate zones meet.
 */

import type { Position } from "geojson";

import { AXIAL_TILT_DEG } from "./geo";

/** The lines this file makes, one feature per line, in the shape geoLineSegments reads. */
export interface GeoLineCollection {
  features: { geometry: { type: "LineString"; coordinates: Position[] } }[];
}

/** Latitudes of the lines with names. The equator is 0. */
export const SPECIAL_LATITUDES = [
  0,
  AXIAL_TILT_DEG,
  -AXIAL_TILT_DEG,
  90 - AXIAL_TILT_DEG,
  -(90 - AXIAL_TILT_DEG),
] as const;

/** The prime meridian, through Greenwich. */
export const PRIME_MERIDIAN = 0;

/**
 * A line of latitude all the way round. Points every 90°, as geoLineSegments goes
 * the short way between two points, so -180 to 180 in one step would be no line at all.
 */
function parallel(lat: number): Position[] {
  return [-180, -90, 0, 90, 180].map((lng) => [lng, lat]);
}

/** A line of longitude from pole to pole. geoLineSegments fills in the steps. */
function meridian(lng: number): Position[] {
  return [
    [lng, -90],
    [lng, 90],
  ];
}

/** Every multiple of `stepDeg` inside the range, ends included, e.g. -90 to 90 by 30. */
function multiples(stepDeg: number, from: number, to: number) {
  const out: number[] = [];
  for (let v = Math.ceil(from / stepDeg) * stepDeg; v <= to; v += stepDeg) out.push(v);
  return out;
}

function collection(lines: Position[][]): GeoLineCollection {
  return {
    features: lines.map((coordinates) => ({ geometry: { type: "LineString", coordinates } })),
  };
}

/**
 * The even grid: lines of latitude and longitude every `stepDeg` degrees. The poles
 * are points, not lines, so they're left out, and so is 180°, the same line as -180°.
 * With `skipZero`, the equator and prime meridian are left out too, for when
 * specialLines draws them.
 */
export function graticuleLines(stepDeg: number, { skipZero = false } = {}): GeoLineCollection {
  if (!(stepDeg > 0)) throw new Error(`graticuleLines: the step must be above 0, got ${stepDeg}`);
  const keep = (v: number) => !(skipZero && v === 0);
  const lats = multiples(stepDeg, -90, 90).filter((lat) => Math.abs(lat) < 90 && keep(lat));
  const lngs = multiples(stepDeg, -180, 180).filter((lng) => lng < 180 && keep(lng));
  return collection([...lats.map(parallel), ...lngs.map(meridian)]);
}

/** Lines of longitude from pole to pole, one at each of `lngs`, e.g. the sun-time lines. */
export function meridianLines(lngs: readonly number[]): GeoLineCollection {
  return collection(lngs.map(meridian));
}

/** The equator, the tropics, the polar circles and the prime meridian. */
export function specialLines(): GeoLineCollection {
  return collection([...SPECIAL_LATITUDES.map(parallel), meridian(PRIME_MERIDIAN)]);
}

/** The tropics and the polar circles: the borders between the climate zones (lib/map/heatmap.ts). */
export function zoneBorderLines(): GeoLineCollection {
  return collection(SPECIAL_LATITUDES.filter((lat) => lat !== 0).map(parallel));
}
