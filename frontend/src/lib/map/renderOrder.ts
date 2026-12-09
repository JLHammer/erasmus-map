/*
 * renderOrder.ts: the order the scene's see-through things are drawn in, all in one
 * place. three draws lower values first; anything without one is 0: the globe, the
 * atmosphere and the map lines.
 */

export const RENDER_ORDER = {
  /**
   * The sky, before everything else see-through: the sun's glow over the stars, and
   * the moon over both, so its dark side hides what's behind it.
   */
  stars: -3,
  sun: -2,
  moon: -1,
  /** Names: under the pins, over the map. City names and captions over country names. */
  countryLabel: 8,
  /** The sun-time lines' hours: names on the map, like the countries'. */
  sunTimeLabel: 8,
  /** The heatmap's region names, like the countries'. */
  heatZoneLabel: 8,
  cityLabel: 9,
  /**
   * Pins, after the globe and the map lines. A cluster adds its count, so bigger ones
   * come last.
   */
  pin: 10,
  /**
   * The debug overlays (scene/debug/), over everything else: the tap targets, the name
   * boxes over them, and the map seams on top.
   */
  debugTapTargets: 980,
  debugNameBoxes: 990,
  debugSeams: 1000,
} as const;
