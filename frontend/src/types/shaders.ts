/*
 * shaders.ts: types for the scene's shader materials, and the wide lines drawn with one.
 */

import type { ShaderMaterial } from "three";
import type { LineMaterial } from "three/addons/lines/LineMaterial.js";
import type { LineSegments2 } from "three/addons/lines/LineSegments2.js";
import type { LineSegmentsGeometry } from "three/addons/lines/LineSegmentsGeometry.js";

/**
 * Wide line segments (see useLineSegments). three types a LineSegments2's geometry and
 * material as any mesh's, so naming them here makes them typed.
 */
export type WideLine = LineSegments2 & {
  geometry: LineSegmentsGeometry;
  material: LineMaterial;
};

/**
 * A ShaderMaterial with the uniforms it was made with. three types every material's
 * uniforms as a loose record, so naming them here makes reading them typed and checked.
 */
export interface ShaderMaterialWith<U extends ShaderMaterial["uniforms"]> extends ShaderMaterial {
  uniforms: U;
}
