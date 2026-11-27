/*
 * placement.ts: where the overlay UI goes on screen.
 *
 * - The info box is a side panel on the right, vertically centred. Its right edge
 *   lines up with the right edge of the info button above it, as both keep
 *   SCREEN_MARGIN_PX from the screen edge.
 * - A location's chips sit beside its pin, on the left by default, so they stay
 *   clear of the info box on the right.
 *
 * Everything is kept inside the screen. All values are CSS pixels, measured from
 * the top-left corner of the canvas.
 */

import type { ScreenPoint, ScreenSize } from "../types/screen";

/** Space kept free between the screen edges and the overlay UI (the info box, the view toggle). */
export const SCREEN_MARGIN_PX = 16;
/** A panel's width (ui/Panel.tsx), here for the news drawer's room on the map (newsDrawer.ts). */
export const PANEL_WIDTH_PX = 400;
/** Space between a pin's centre line and the chips beside it, clear of the expanded pin's halo. */
export const PIN_GAP_PX = 32;

/**
 * Keeps a box inside the screen margins along one axis. A box too big for the
 * screen is aligned to the start margin (left or top).
 */
function keepInside(start: number, size: number, screenSize: number) {
  return Math.max(SCREEN_MARGIN_PX, Math.min(start, screenSize - SCREEN_MARGIN_PX - size));
}

/** The top-left corner for the side panel: against the right margin, vertically centred. */
export function sidePanelPosition(box: ScreenSize, screen: ScreenSize): ScreenPoint {
  return {
    x: keepInside(screen.width - SCREEN_MARGIN_PX - box.width, box.width, screen.width),
    y: keepInside((screen.height - box.height) / 2, box.height, screen.height),
  };
}

/**
 * The top-left corner for a box beside a point (a pin), vertically centred on it:
 * left of the point, or right of it when there's room only there.
 */
export function besidePoint(point: ScreenPoint, box: ScreenSize, screen: ScreenSize): ScreenPoint {
  const left = point.x - PIN_GAP_PX - box.width;
  const right = point.x + PIN_GAP_PX;
  const fitsLeft = left >= SCREEN_MARGIN_PX;
  const fitsRight = right + box.width <= screen.width - SCREEN_MARGIN_PX;
  return {
    x: keepInside(!fitsLeft && fitsRight ? right : left, box.width, screen.width),
    y: keepInside(point.y - box.height / 2, box.height, screen.height),
  };
}
