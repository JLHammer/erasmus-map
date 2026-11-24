/*
 * dock.ts: the sizes in the dock along the bottom edge (ui/Dock.tsx), which magnifies
 * the icon under the finger (or the mouse) like the macOS Dock.
 *
 * The icon under the finger grows the most, its neighbours less, and the icons
 * further out stay at their resting size. The size falls off smoothly with the
 * distance, so the bulge glides along with a finger sliding across the dock instead
 * of jumping from icon to icon.
 *
 * Distances are measured on the dock at rest (every icon at DOCK_ICON_PX), not on the
 * magnified dock, as macOS does: otherwise the growing icons would move away under
 * the finger, which would change their size, which would move them again.
 */

/**
 * Marks the dock and its layers button in the page. Touches on them don't count as using the screen
 * (useTouchTracking), so its switches don't stop the idle spin or each other.
 */
export const DOCK_ATTRIBUTE = "data-dock";

/** The dock's and its layers icon's ids, to move the focus between them from the keyboard. */
export const DOCK_ID = "dock";
export const DOCK_BUTTON_ID = "dock-button";

/**
 * How long the dock stays open with nobody touching the screen or the dock, before
 * it folds back into its icon and the screen is back to its calm look. The same as
 * the idle spin's wait.
 */
export const DOCK_IDLE_CLOSE_MS = 30_000;

/** An icon at rest: big enough for a finger. */
export const DOCK_ICON_PX = 48;
export const DOCK_GAP_PX = 8;
/** Between the icons and the dock's edges. */
export const DOCK_PADDING_PX = 8;
/** The icon under the finger, as a multiple of its resting size. */
export const DOCK_MAX_SCALE = 1.7;
/**
 * How far the bulge reaches, in icons: an icon one away grows halfway, one this far
 * away not at all.
 */
export const DOCK_REACH = 2;

/**
 * How quickly a tile's fill fades once it shrinks back: the time constant of the
 * fade, in milliseconds. About half a second to fade away, slower than the tile
 * shrinks, so the tiles settle back gently instead of snapping to their colours.
 */
export const DOCK_FILL_FADE_MS = 150;

/** From one icon's centre to the next, at rest. */
const STEP_PX = DOCK_ICON_PX + DOCK_GAP_PX;

/** The dock's width at rest, padding included. */
export function dockRestWidth(count: number) {
  return 2 * DOCK_PADDING_PX + count * DOCK_ICON_PX + Math.max(0, count - 1) * DOCK_GAP_PX;
}

/** An icon's centre at rest, from the dock's left edge. */
export function dockRestCenter(index: number) {
  return DOCK_PADDING_PX + index * STEP_PX + DOCK_ICON_PX / 2;
}

/**
 * An icon's scale when its resting centre is `distancePx` from the finger: from
 * DOCK_MAX_SCALE right under it, down a smooth cosine curve, to 1 at DOCK_REACH icons
 * away and beyond. No finger (Infinity) leaves every icon at 1.
 */
export function dockScale(distancePx: number) {
  const icons = Math.abs(distancePx) / STEP_PX;
  if (!(icons < DOCK_REACH)) return 1;
  return 1 + ((DOCK_MAX_SCALE - 1) * (1 + Math.cos((Math.PI * icons) / DOCK_REACH))) / 2;
}

/**
 * The icon nearest the finger at `x` on the dock at rest (from its left edge), whose
 * name is shown, or null when the finger is beyond the dock's ends.
 */
export function dockIndexAt(x: number, count: number) {
  if (!(x >= 0 && x <= dockRestWidth(count)) || count === 0) return null;
  const index = Math.round((x - dockRestCenter(0)) / STEP_PX);
  return Math.min(count - 1, Math.max(0, index));
}

/**
 * How far a tile has grown, as a multiple of its resting size, when its solid fill is
 * fully in: by then it stands far enough past the dock's top edge for the edge to show.
 */
export const DOCK_FILL_SOLID_AT = 1.1;

/**
 * How solid a tile's fill should be at a size in pixels: none at rest, fully in at
 * DOCK_FILL_SOLID_AT times its resting size, so the dock's top edge never shows
 * through a tile that stands up past it, the finger's or its neighbours'.
 */
export function dockFillFor(sizePx: number) {
  const grown = (sizePx - DOCK_ICON_PX) / (DOCK_ICON_PX * (DOCK_FILL_SOLID_AT - 1));
  return Math.min(1, Math.max(0, grown));
}

/**
 * A tile's fill `dtMs` later: it rises with the tile straight away (the edge must
 * never show through a growing tile), and fades out gently towards `want` when the
 * tile shrinks. Snaps to 0 once it's too faint to see, so it can settle.
 */
export function stepDockFill(current: number, want: number, dtMs: number) {
  if (want >= current) return want;
  const next = want + (current - want) * Math.exp(-dtMs / DOCK_FILL_FADE_MS);
  return next < 0.005 ? want : next;
}
