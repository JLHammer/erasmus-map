/*
 * mapScale.ts: the scale bar's numbers (ui/ScaleBar.tsx): how many km one screen pixel
 * covers where the bar measures, and the round length the ruler shows.
 *
 * It's a km ruler only, with no 1:X ratio: a ratio needs the screen's physical size,
 * which the browser can't know, while the ruler is drawn in the same pixels as the map
 * and so is right on any screen. Even at the closest zoom, on the flat map far north
 * where longitude is stretched most (MAX_SCALE_LAT_DEG), the ruler is about 10 km, so
 * it never needs metres.
 */

import { MathUtils } from "three";

import { unitsPerPixel } from "../camera/zoom";
import { EARTH_RADIUS_KM, GLOBE_RADIUS } from "./geo";

/**
 * The flat map stretches east–west by 1/cos(latitude), endlessly at the poles. Past this
 * latitude the bar keeps the scale it has here.
 */
const MAX_SCALE_LAT_DEG = 85;

/**
 * Km per CSS pixel along the scale bar, lying flat (east–west) or upright
 * (north–south), at latitude `lat`.
 *
 * On the globe it's the same both ways and the same everywhere at the screen centre,
 * which is where it's measured: further out the ground is seen at an angle, with no one
 * scale. On the flat map (equirectangular) north–south is true everywhere, while a
 * degree of longitude shrinks on the ground towards the poles but is drawn as wide as
 * at the equator, so east–west a pixel covers cos(lat) as many km: half at 60°. There
 * `lat` is the latitude the bar lies on (latAtScreenY). `morph` is the eased morph
 * (lib/map/morph.ts easedMorph), so the bar follows what's drawn during the view switch.
 */
export function kmPerPixel(
  altitude: number,
  viewportHeight: number,
  lat: number,
  morph: number,
  vertical = false,
) {
  const kmPerUnit = EARTH_RADIUS_KM / GLOBE_RADIUS;
  const km = unitsPerPixel(altitude, viewportHeight) * kmPerUnit;
  if (vertical) return km;
  const clamped = MathUtils.clamp(lat, -MAX_SCALE_LAT_DEG, MAX_SCALE_LAT_DEG);
  return km * MathUtils.lerp(1, Math.cos(clamped * MathUtils.DEG2RAD), morph);
}

/**
 * The flat map's latitude at height `y` on screen (CSS pixels from the top), with
 * `centerLat` at the screen's middle. Past the map's top or bottom edge it goes past
 * ±90°, which kmPerPixel clamps.
 */
export function latAtScreenY(
  centerLat: number,
  altitude: number,
  viewportHeight: number,
  y: number,
) {
  const units = (viewportHeight / 2 - y) * unitsPerPixel(altitude, viewportHeight);
  return centerLat + (units / GLOBE_RADIUS) * MathUtils.RAD2DEG;
}

/** The round lengths a ruler shows: 1, 2 or 5 times a power of ten. */
const NICE_STEPS = [5, 2, 1] as const;

/**
 * The ruler's length: the longest round length (1, 2 or 5 × 10ⁿ km) that fits in
 * `maxWidthPx`, and how wide it's drawn.
 */
export function scaleBarLength(kmPerPx: number, maxWidthPx: number) {
  const maxKm = kmPerPx * maxWidthPx;
  const power = 10 ** Math.floor(Math.log10(maxKm));
  const step = NICE_STEPS.find((s) => s * power <= maxKm) ?? 1;
  const km = step * power;
  return { km, widthPx: km / kmPerPx };
}

/**
 * Rounds km per pixel to 3 significant digits, so a store selector (useMapScale) changes
 * only when the scale really does, not on every frame of a pinch.
 */
export function roundScale(kmPerPx: number) {
  return Number(kmPerPx.toPrecision(3));
}
