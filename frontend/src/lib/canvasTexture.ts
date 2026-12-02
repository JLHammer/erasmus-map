/*
 * canvasTexture.ts: pictures drawn on a canvas (pins, clusters, names on the map) and
 * the material that shows them over the map. The system font draws the text, so
 * nothing needs downloading and nothing suspends.
 */

import { CanvasTexture, MeshBasicMaterial, SRGBColorSpace, type Texture } from "three";

/**
 * Draws a `width` × `height` CSS-pixel picture with `draw`, at `resolution` times that
 * many pixels so it stays sharp on high-DPI screens, and returns it as a texture.
 */
export function drawTexture(
  width: number,
  height: number,
  resolution: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement("canvas");
  canvas.width = width * resolution;
  canvas.height = height * resolution;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(resolution, resolution);
  draw(ctx);

  const texture = new CanvasTexture(canvas);
  // The Canvas is `flat`, so with the sRGB colour space the theme colours come out exact.
  texture.colorSpace = SRGBColorSpace;
  // Premultiplied, so soft, see-through edges don't blend into dark fringes when shrunk.
  texture.premultiplyAlpha = true;
  return texture;
}

/**
 * The material for a picture from drawTexture shown over the map: see-through, drawn in
 * its render order without the depth test (code hides what's on the far side). R3F
 * doesn't dispose a material passed in as a prop, so the caller disposes it.
 */
export function overlayMaterial(map: Texture) {
  return new MeshBasicMaterial({
    map,
    transparent: true,
    premultipliedAlpha: true,
    depthTest: false,
    depthWrite: false,
  });
}
