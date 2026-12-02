/*
 * glsl.ts: turns values from the theme and lib/ into GLSL literals, so the shaders are
 * written with the same numbers and colours as the rest of the app.
 */

import { Color } from "three";

/** A colour as a GLSL vec3, in the linear colour space the shaders work in. */
export function glslColor(hex: string) {
  const { r, g, b } = new Color(hex);
  return `vec3(${r.toFixed(4)}, ${g.toFixed(4)}, ${b.toFixed(4)})`;
}

/** A number as a GLSL float literal (GLSL needs the decimal point). */
export const glslFloat = (n: number) => n.toFixed(4);
