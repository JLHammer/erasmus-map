/*
 * stars.ts: the star field behind the globe (scene/effects/Stars.tsx): each star's
 * brightness, size and colour from its catalogue magnitude and colour index, and the
 * sky's turn with the time of day, so the stars sit where they really are.
 */

import { Color, MathUtils, Matrix3, Matrix4, Vector3 } from "three";

import { theme } from "../../styles/theme";
import type { ProjectionFrame } from "../../types/map";
import { latLngToDirection, toFrame, wrapLng } from "../map/geo";
import { siderealTime } from "./sun";

/** Overall brightness of the stars (0 = off). */
export const STAR_BRIGHTNESS = 0.7;

/** The brightest star's magnitude (Sirius) and the faintest in the file. */
const BRIGHTEST_MAGNITUDE = -1.5;
const FAINTEST_MAGNITUDE = 5.5;

/** How bright the faintest stars are, relative to the brightest. */
const FAINTEST_BRIGHTNESS = 0.25;

/** Star sizes in CSS pixels, for the faintest and the brightest star. */
const SIZE = { faintest: 1.5, brightest: 3.5 };

/** How much of a star's real colour shows (0 = all white, 1 = full colour). */
const STAR_TINT = 0.35;

/** Star colours by B−V colour index: hot blue-white, sun-like white, cool orange. */
const HOT_COLOR = new Color(theme.colors.starHot);
const MID_COLOR = new Color(theme.colors.starMid);
const COOL_COLOR = new Color(theme.colors.starCool);
/** What the colours are toned down towards (STAR_TINT): plain white, not a theme colour. */
const WHITE = new Color(1, 1, 1);

/** 0 for the faintest star in the file, 1 for the brightest. */
function brightnessRank(magnitude: number) {
  return MathUtils.clamp(
    (FAINTEST_MAGNITUDE - magnitude) / (FAINTEST_MAGNITUDE - BRIGHTEST_MAGNITUDE),
    0,
    1,
  );
}

/**
 * How bright a star looks, 0 to 1. The real difference between the brightest and
 * faintest is about 600×, far too much for a screen, so it's squeezed into a gentle
 * curve that still lets the well-known stars stand out.
 */
export function starBrightness(magnitude: number) {
  return FAINTEST_BRIGHTNESS + (1 - FAINTEST_BRIGHTNESS) * brightnessRank(magnitude) ** 1.5;
}

/** A star's size in CSS pixels. */
export function starSize(magnitude: number) {
  return MathUtils.lerp(SIZE.faintest, SIZE.brightest, brightnessRank(magnitude));
}

/** A star's colour from its B−V index (−0.3 is hot and blue, 1.6 cool and orange), toned down. */
export function starColor(bv: number, target = new Color()) {
  if (bv < 0.3) target.lerpColors(HOT_COLOR, MID_COLOR, MathUtils.clamp((bv + 0.3) / 0.6, 0, 1));
  else target.lerpColors(MID_COLOR, COOL_COLOR, MathUtils.clamp((bv - 0.3) / 1.3, 0, 1));
  return target.lerp(WHITE, 1 - STAR_TINT);
}

/** The stars as arrays for the GPU, from the flat list in stars.json. */
export function buildStars(flat: readonly number[]) {
  const count = Math.floor(flat.length / 4);
  const directions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const direction = new Vector3();
  const color = new Color();
  for (let i = 0; i < count; i++) {
    // Four numbers a star, and i < count keeps all four in the list.
    const [ra, dec, magnitude, bv] = flat.slice(i * 4, i * 4 + 4) as [
      number,
      number,
      number,
      number,
    ];
    // On the sky, right ascension works like longitude and declination like latitude.
    latLngToDirection(dec, ra, direction).toArray(directions, i * 3);
    starColor(bv, color)
      .multiplyScalar(starBrightness(magnitude))
      .toArray(colors, i * 3);
    sizes[i] = starSize(magnitude);
  }
  return { count, directions, colors, sizes };
}

const _axis = [new Vector3(), new Vector3(), new Vector3()] as const;
const _basis = new Matrix4();

/** Where a point on the sky is, as seen in the scene's frame at `date`. */
export function skyDirectionInFrame(
  ra: number,
  dec: number,
  date: Date,
  frame: ProjectionFrame,
  target = new Vector3(),
) {
  // The longitude below the star: its right ascension minus how far the Earth has turned.
  const { lat, lng } = toFrame(dec, wrapLng(ra - siderealTime(date)), frame);
  return latLngToDirection(lat, lng, target);
}

/**
 * The rotation that takes the stars' sky directions (as built by buildStars) to the
 * scene's frame at `date`: the sky turned by the Earth's rotation, then by the frame
 * (see toFrame in geo.ts). Both are rotations, so three points are enough to pin it
 * down; the shader then turns every star with it.
 */
export function skyRotation(date: Date, frame: ProjectionFrame, target = new Matrix3()) {
  // Where the sky's x, y and z axes end up (latLngToDirection: east is +x, north +y, lng 0 +z).
  skyDirectionInFrame(90, 0, date, frame, _axis[0]);
  skyDirectionInFrame(0, 90, date, frame, _axis[1]);
  skyDirectionInFrame(0, 0, date, frame, _axis[2]);
  return target.setFromMatrix4(_basis.makeBasis(..._axis));
}
