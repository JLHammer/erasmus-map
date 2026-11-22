/*
 * atmosphere.ts: the look of the atmosphere, shared by the halo around the globe
 * (scene/effects/Atmosphere.tsx) and the haze on the globe's own edge
 * (scene/shaders/globe.ts). Adjust freely.
 *
 * The theory, in short: air scatters sunlight, blue far more than red. Looking at
 * the Earth's edge, the line of sight skims through much more air than looking
 * straight down, so the edge glows blue, and just past it the air alone glows
 * against space. Air only glows where the sun reaches it, and at sunset the light
 * has crossed so much air that mostly orange is left. Instead of simulating that,
 * the shaders use how close a line of sight passes to the surface (see
 * shaders/atmosphere.ts), which looks right and costs almost nothing.
 */

import { MathUtils } from "three";

import { GLOBE_RADIUS } from "./geo";

/**
 * The halo's outer edge, as a multiple of the globe's radius. The real atmosphere is
 * about 1.015, too thin to see at this scale. Must stay below the closest the camera
 * gets (1 + GLOBE_ALTITUDE.min = 1.3), or the camera ends up inside the halo.
 */
export const ATMOSPHERE_RADIUS = 1.035 * GLOBE_RADIUS;

/** The glow's colour where the sun is high, and at sunset and sunrise. */
export const DAY_GLOW_COLOR = "#8FB8EA";
export const DUSK_GLOW_COLOR = "#E0A383";

/** How bright the halo is right at the globe's edge (0 = off). */
export const HALO_STRENGTH = 0.6;
/** How quickly the halo fades outwards: higher hugs the edge more tightly. */
export const HALO_FALLOFF = 2.5;

/** How strong the blue haze on the globe's edge is (0 = off). */
export const HAZE_STRENGTH = 0.35;
/** How far in from the edge the haze reaches: higher keeps it closer to the edge. */
export const HAZE_FALLOFF = 3.5;

/** How much glow is left on the night side, so the globe's outline never vanishes. */
export const NIGHT_GLOW = 0.03;

/** The morph (0 = globe, 1 = flat map) by which the atmosphere has faded out. */
const FADE_END = 0.15;

/**
 * How visible the atmosphere is at a morph: fully on the globe, gone soon after the
 * globe starts unfolding, as the flat map has no edge for air to glow around.
 */
export function atmosphereFade(morph: number) {
  return 1 - MathUtils.smoothstep(morph, 0, FADE_END);
}
