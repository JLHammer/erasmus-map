/*
 * clouds.ts: the look of the clouds on the map (scene/Globe.tsx, scene/shaders/globe.ts).
 *
 * The clouds are painted into the map's own surface, not drawn as a shell above it, so
 * the pins, names and lines are always drawn over them and they come along onto the flat
 * map. They're one fixed picture (the blue channel of earth_bump_roughness_clouds.jpg),
 * not today's weather, and nothing moves them. To keep the map readable they stay partly
 * see-through, leave out the thinnest haze, and fade out a little on the night side,
 * when zoomed in close (where people want to read a place) and a little on the flat map
 * (the view for reading). At night they hide part of the city lights under them, so
 * thick cloud shows as dark gaps in the lights.
 */

import { MathUtils } from "three";

import { GLOBE_RADIUS } from "./geo";

/** Cloud cover below this (0–1) counts as clear sky: it leaves out the thin haze. */
export const CLOUD_THRESHOLD = 0.2;
/** How much the thickest cloud covers the ground (0–1), so the countries always show. */
export const CLOUD_OPACITY = 0.55;
/**
 * How much of the clouds is left on the night side, on top of the night's own dimming
 * (which already darkens them with the land), so they read as faint grey in moonlight.
 */
export const NIGHT_CLOUDS = 0.7;
/** How much the thickest cloud hides the city lights under it (0–1). */
export const CLOUD_LIGHTS_HIDDEN = 0.8;
/** How strong the clouds are on the flat map, compared with the globe. */
export const FLAT_CLOUDS = 0.6;

/**
 * The camera's altitudes between which the clouds fade out as the map is zoomed in:
 * whole at `start` and above, gone at `end` and below.
 */
export const CLOUD_ZOOM_FADE = { start: 1.2 * GLOBE_RADIUS, end: 0.5 * GLOBE_RADIUS };

/** How much of the clouds shows at the camera's altitude (0–1). */
export function cloudZoomFade(altitude: number) {
  return MathUtils.smoothstep(altitude, CLOUD_ZOOM_FADE.end, CLOUD_ZOOM_FADE.start);
}

/**
 * The clouds' strength at a morph (0 = globe, 1 = flat map) and altitude, before the
 * dock's fade: lighter on the flat map and fading out close up.
 */
export function cloudStrength(morph: number, altitude: number) {
  return cloudZoomFade(altitude) * MathUtils.lerp(1, FLAT_CLOUDS, morph);
}
