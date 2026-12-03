/*
 * mapBrightness: how bright the map's land is drawn (scene/Globe.tsx,
 * scene/shaders/globe.ts).
 *
 * Dimming the satellite picture helps the pins and names read over bright land, like the
 * Sahara and the polar ice. It keeps its own colours, and dims the land on both the day
 * and the night side; the city lights stay as they are. The real build always draws
 * MAP_BRIGHTNESS. The debug panel's Map brightness switch tries another value live
 * (window.__mapBrightness), and its Reset button goes back to MAP_BRIGHTNESS.
 */

/** The map's brightness: 1 is the satellite picture as it is, today's look. */
export const MAP_BRIGHTNESS = 1;

/** The debug panel's slider: from half as bright up to today's look. */
export const MAP_BRIGHTNESS_SLIDER = { min: 0.5, max: 1, step: 0.05 } as const;
