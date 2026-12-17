/*
 * hourRow.ts: the latitude of the row of sun-time hours (scene/Labels.tsx).
 *
 * The row follows a line of latitude: the one that crosses the middle of the view a
 * little under the screen's middle on the globe, and near the bottom on the flat map.
 * Near a pole, where all the lines meet, it moves towards the equator until the hours
 * have room, so looking down on a pole they make a ring round it.
 *
 * It works from a `project` function, so it needs no camera: Labels passes one that
 * projects with this frame's camera. All sizes are CSS pixels.
 */

import { MathUtils } from "three";

import type { LatLng } from "../../types/geo";
import type { ScreenPoint } from "../../types/screen";
import { GLOBE_RADIUS } from "../map/geo";
import { HOUR_DEG } from "./sunTime";

/**
 * Where the row crosses the middle of the view: on the globe this far down the screen,
 * a little under the middle the camera looks at...
 */
const HOUR_ROW_GLOBE = 0.55;
/** ...and on the flat map this far above the bottom edge, clear of the zoom buttons. */
const HOUR_ROW_FLAT_FROM_BOTTOM_PX = 96;
/**
 * Towards the poles the lines crowd together, as all of them meet there. Where two
 * neighbouring hours would be closer than this on screen, the row moves towards the
 * equator until they aren't...
 */
const HOUR_MIN_SPACING_PX = 56;
/**
 * ...or closer than this share of the most two lines are ever apart (at the equator,
 * facing the camera), on a globe zoomed out so far that they never get 56 px apart.
 */
const HOUR_MIN_SPACING_SHARE = 0.7;
/** The row's latitude is found along the meridian through the middle of the view, in these steps. */
export const HOUR_ROW_STEP_DEG = 1;
/** The row is looked for up to this close to the poles. */
const HOUR_ROW_MAX_LAT = 89;

/** Where a point is on screen, or null where it's (nearly) over the horizon. */
export type Project = (at: LatLng) => { point: ScreenPoint } | null;

/** The row's height on screen, from the morph (0 globe, 1 flat) and the screen's height. */
export function hourRowY(morph: number, height: number): number {
  return MathUtils.lerp(HOUR_ROW_GLOBE * height, height - HOUR_ROW_FLAT_FROM_BOTTOM_PX, morph);
}

/**
 * The latitude at height `y` on screen along the meridian `lng`, or null where it
 * doesn't get there on this side of the horizon.
 */
export function latitudeAt(project: Project, lng: number, y: number): number | null {
  let last: ScreenPoint | null = null;
  for (let lat = -HOUR_ROW_MAX_LAT; lat <= HOUR_ROW_MAX_LAT; lat += HOUR_ROW_STEP_DEG) {
    const point = project({ lat, lng })?.point ?? null;
    if (point && last && last.y >= y !== point.y >= y) {
      return lat - HOUR_ROW_STEP_DEG * (1 - (last.y - y) / (last.y - point.y));
    }
    last = point;
  }
  return null;
}

/**
 * How far apart two neighbouring hours would be on the row at `lat`, on the meridian
 * `lng`. 0 where either is over the horizon.
 */
function hourSpacing(project: Project, lat: number, lng: number): number {
  const a = project({ lat, lng });
  const b = project({ lat, lng: lng + HOUR_DEG });
  return a && b ? Math.hypot(b.point.x - a.point.x, b.point.y - a.point.y) : 0;
}

/**
 * The row's latitude: where the meridian through the middle of the view (`center`)
 * crosses height `y`, or nearest the pole the camera is over when it doesn't (looking
 * down on a pole). Then moved towards the equator while the hours would be too close.
 * `unitsPerPixel`: the scene's units per CSS pixel at this zoom.
 */
export function hourRowLatitude(
  project: Project,
  center: LatLng,
  y: number,
  unitsPerPixel: number,
): number {
  let lat = latitudeAt(project, center.lng, y) ?? Math.sign(center.lat) * HOUR_ROW_MAX_LAT;
  const widest = (GLOBE_RADIUS * HOUR_DEG * MathUtils.DEG2RAD) / unitsPerPixel;
  const minSpacing = Math.min(HOUR_MIN_SPACING_PX, HOUR_MIN_SPACING_SHARE * widest);
  while (lat !== 0 && hourSpacing(project, lat, center.lng) < minSpacing) {
    const step = Math.min(HOUR_ROW_STEP_DEG, Math.abs(lat));
    lat -= Math.sign(lat) * step;
  }
  return lat;
}
