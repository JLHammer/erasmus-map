/*
 * settings.ts: the setting types the rest of the app shares. The ones that describe a
 * single setting (its kind, where it's shown, its limits) are in lib/overlay/settings.ts, next
 * to SETTINGS.
 */

/** The headings the settings are grouped under, in the panel. */
export type SettingGroup = "accessibility" | "map" | "graticule";

/** The two docks, one on each side of the screen. */
export type DockSide = "left" | "right";
