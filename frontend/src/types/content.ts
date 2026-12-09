/*
 * content.ts: types for what the map says about its content (lib/overlay/contentStatus.ts,
 * ui/MapStatus.tsx).
 */

/**
 * Why the map has no pins: the activities couldn't be loaded (`error`), or they loaded
 * and there are none right now (`empty`).
 */
export type ContentStatus = "error" | "empty";
