/*
 * shaders.ts: types for the scene's shader materials.
 */

import type { ShaderMaterial } from "three";

/**
 * A ShaderMaterial with the uniforms it was made with. three types every material's
 * uniforms as a loose record, so naming them here makes reading them typed and checked.
 */
export interface ShaderMaterialWith<U extends ShaderMaterial["uniforms"]> extends ShaderMaterial {
  uniforms: U;
}
