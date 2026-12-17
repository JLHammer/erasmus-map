/*
 * dock.ts: the sizes in the docks on the left and right edges (ui/Dock.tsx), which
 * magnify the icon under the finger (or the mouse) like the macOS Dock.
 *
 * The icon under the finger grows the most, its neighbours less, and the icons
 * further out stay at their resting size. The size falls off smoothly with the
 * distance, so the bulge glides along with a finger sliding along the dock instead
 * of jumping from icon to icon.
 *
 * The docks stand upright, so their length runs from top to bottom: "along the dock"
 * is measured down from its top end.
 *
 * Distances are measured on the dock at rest (every icon at DOCK_ICON_PX), not on the
 * magnified dock, as macOS does: otherwise the growing icons would move away under
 * the finger, which would change their size, which would move them again.
 */

import type { DockSide } from "../../types/settings";

/** A motion transition that ends at once: the docks' animations with reduced motion on. */
export const INSTANT_TRANSITION = { duration: 0 };

/** How a dock unfolds out of its icon, and the sky calendar out of its button. */
const UNFOLD_TRANSITION = { duration: 0.2, ease: "easeOut" as const };

/** The unfold's transition: at once with reduced motion. */
export const unfoldTransition = (reduceMotion: boolean) =>
  reduceMotion ? INSTANT_TRANSITION : UNFOLD_TRANSITION;

/**
 * Marks the docks and their icons in the page, with the side as its value. A touch on
 * them doesn't close the other dock (ui/Dock.tsx), and one outside them closes them
 * without stopping the idle spin (useTouchTracking).
 */
export const DOCK_ATTRIBUTE = "data-dock";

/** A dock's and its icon's ids, to move the focus between them from the keyboard. */
export const dockId = (side: DockSide) => `dock-${side}`;
export const dockButtonId = (side: DockSide) => `dock-button-${side}`;

/**
 * How long a dock stays open with nobody touching the screen or the docks, before
 * it folds back into its icon and the screen is back to its calm look.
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

/** From one icon's centre to the next, at rest. */
const STEP_PX = DOCK_ICON_PX + DOCK_GAP_PX;

/** The dock's length at rest, padding included. */
export function dockRestLength(count: number) {
  return 2 * DOCK_PADDING_PX + count * DOCK_ICON_PX + Math.max(0, count - 1) * DOCK_GAP_PX;
}

/** An icon's centre at rest, from the dock's top end. */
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
 * The icon nearest the finger at `along` on the dock at rest (from its top end), whose
 * name is shown, or null when the finger is beyond the dock's ends.
 */
export function dockIndexAt(along: number, count: number) {
  if (!(along >= 0 && along <= dockRestLength(count)) || count === 0) return null;
  const index = Math.round((along - dockRestCenter(0)) / STEP_PX);
  return Math.min(count - 1, Math.max(0, index));
}
