/*
 * celestial.ts: the look of the sun and the moon behind the globe
 * (scene/effects/Sun.tsx and Moon.tsx).
 *
 * They're where they really are (lib/sun.ts, lib/moon.ts), like the stars: infinitely
 * far away, so moving the camera never shifts them and the globe hides them. Only
 * their size is made up: both really look half a degree wide, about 12 pixels on an
 * HD screen, too small to notice. The real sun and moon look equally big from the
 * Earth, so they share one size here too.
 *
 * Because they're drawn too big, they would overlap at many new moons when there is
 * no eclipse. The new moon's lit side faces away from us anyway, so it fades out near
 * the sun, as it's lost in the sun's glare in real life (moonVisibility). Eclipses
 * aren't shown.
 */

import { MathUtils } from "three";

/**
 * The order the sky is drawn in, before everything else see-through: the sun's glow
 * over the stars, and the moon over both, so its dark side hides what's behind it.
 */
export const SKY_RENDER_ORDER = { stars: -3, sun: -2, moon: -1 };

/** The sun's and the moon's radius, in degrees at the middle of the screen (really 0.26). */
export const DISC_RADIUS_DEG = 1.3;
/** The same radius as the shader takes it, the tangent of the angle (uSize in shaders/celestial.ts). */
export const DISC_SIZE = Math.tan(DISC_RADIUS_DEG * MathUtils.DEG2RAD);

/** How far the sun's glow reaches, in disc radii. */
export const SUN_GLOW_RADII = 9;

/** The sun's disc, and the warm glow around it. */
export const SUN_COLOR = "#FFFDF5";
export const SUN_GLOW_COLOR = "#FFD9A0";
/** How bright the glow is right at the disc's edge (0 = off). */
export const SUN_GLOW_STRENGTH = 0.55;

/** How bright the moon's lit side is. */
export const MOON_BRIGHTNESS = 1.15;
/** How much of the moon's dark side shows, lit by the Earth (0 = not at all). */
export const EARTHSHINE = 0.05;

/** The moon is gone this close to the sun, and fully there this far from it, in degrees. */
const MOON_HIDDEN_DEG = 4;
const MOON_SHOWN_DEG = 14;

/** How visible the moon is (0 to 1) when it stands `elongationDeg` from the sun on the sky. */
export function moonVisibility(elongationDeg: number) {
  return MathUtils.smoothstep(elongationDeg, MOON_HIDDEN_DEG, MOON_SHOWN_DEG);
}
