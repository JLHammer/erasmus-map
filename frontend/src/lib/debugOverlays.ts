/*
 * How the debug overlays (scene/debug/) draw, where their legends in the debug panel
 * (ui/DebugPanel.tsx) need it too, so a legend always looks like what it explains.
 */

// ── The map seams (scene/debug/MapSeams.tsx) ─────────────────────────────────────

/** A seam (full line): where the globe is cut open, or where the map image's edges meet. */
export const SEAM_WIDTH_PX = 3;
/** A meridian opposite a seam (dashed line): nothing breaks there. */
export const MERIDIAN_WIDTH_PX = 2;
/** A dash's length, and the gap after it, about this long on screen. */
export const DASH_PX = 12;

// ── The tap targets (scene/debug/TapTargets.tsx) ──────────────────────────────────

/** How strongly one hit area is filled in. Two overlapping ones are clearly darker. */
export const TAP_TARGET_FILL_OPACITY = 0.25;
