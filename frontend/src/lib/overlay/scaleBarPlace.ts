/*
 * scaleBarPlace.ts: where the scale bar (ui/ScaleBar.tsx) is. It has a corner for each
 * way it lies: lying flat just right of the © button, standing upright above it. A
 * visitor can drag it anywhere on the screen. Its place is kept as an offset from the
 * corner for the way it lies, so in its corner it slides out beside the news drawer
 * like everything else on the left, and dragged it keeps its distance from there.
 */

import type { ScaleBarPlace, Vec2 } from "../../types/map";
import type { ScreenBox, ScreenSize } from "../../types/screen";
import { ROUND_BUTTON_SIZE_PX, SCREEN_MARGIN_PX } from "./placement";

/** In its corner, lying flat: how the screen starts. Shared, so a selector's value stays put. */
export const SCALE_BAR_HOME: ScaleBarPlace = Object.freeze({
  offset: Object.freeze({ x: 0, y: 0 }),
  vertical: false,
});

/** In the corner for the way it lies, so its reset button has nothing to do. */
export function isScaleBarInCorner(place: ScaleBarPlace) {
  return place.offset.x === 0 && place.offset.y === 0;
}

/** In its corner and lying flat, as the screen starts: nothing for the idle reset to do. */
export function isScaleBarHome(place: ScaleBarPlace) {
  return isScaleBarInCorner(place) && !place.vertical;
}

/**
 * `offset`, changed so the scale bar stays inside the screen margins, and right of the
 * news drawer while that's open. `box` is where the bar is on screen now, at `current`
 * offset, and `cornerLeft` its corner's distance from the screen's left edge, or the
 * drawer's (lib/overlay/placement.ts). One too big for the screen keeps to the left and top.
 */
export function clampScaleBarOffset(
  offset: Vec2,
  box: ScreenBox,
  current: Vec2,
  screen: ScreenSize,
  cornerLeft: number,
): Vec2 {
  // Where it would be in its corner, from where it is now.
  const homeRight = box.right - current.x;
  const homeTop = box.top - current.y;
  const homeBottom = box.bottom - current.y;
  const minX = SCREEN_MARGIN_PX - cornerLeft;
  const maxX = screen.width - SCREEN_MARGIN_PX - homeRight;
  const minY = SCREEN_MARGIN_PX - homeTop;
  const maxY = screen.height - SCREEN_MARGIN_PX - homeBottom;
  return {
    x: Math.max(minX, Math.min(offset.x, maxX)),
    y: Math.max(minY, Math.min(offset.y, maxY)),
  };
}

/**
 * The height on screen, in CSS pixels from the top, of the middle of the scale bar
 * lying flat at `offset`: the latitude it measures on the flat map. In its corner it's
 * as tall as the © button beside it, and its ruler sits near enough its middle.
 */
export function scaleBarScreenY(offset: Vec2, viewportHeight: number) {
  return viewportHeight - SCREEN_MARGIN_PX - ROUND_BUTTON_SIZE_PX / 2 + offset.y;
}
