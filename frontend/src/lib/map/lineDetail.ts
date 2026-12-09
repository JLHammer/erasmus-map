/*
 * lineDetail.ts: when the coastlines and borders switch to their full detail.
 *
 * Each of those layers comes in two levels (scripts/build-geo-lines.mjs): simplified,
 * where no line strays more than LOW_TOLERANCE_KM (2.5 km) from the full one, and full.
 * Zoomed out, a pixel covers more than that, so the simplified level looks the same
 * and has far fewer points for the line shader to place. Zoomed in, the full level
 * takes over before the difference would reach a pixel.
 *
 * A web-map zoom level (lib/camera/zoom.ts) covers 40 030 / (512 · 2^zoom) km per pixel:
 * about 2.4 km at zoom 5, 3.4 km at 4.5 and 4.1 km at 4.25. The home view is about
 * zoom 3 on a 1080p screen, so it uses the simplified level.
 */

/** Zooming in past this, the full level fades in. 2.5 km is about 0.7 px here. */
export const DETAIL_MIN_ZOOM = 4.5;

/**
 * Zooming back out, the simplified level returns only below this, so resting right at
 * the threshold doesn't flip the levels back and forth.
 */
export const DETAIL_EXIT_ZOOM = 4.25;

/** Whether the full level should show at `zoom`, given whether it shows now. */
export function wantsDetail(zoom: number, showingDetail: boolean) {
  return zoom >= (showingDetail ? DETAIL_EXIT_ZOOM : DETAIL_MIN_ZOOM);
}
